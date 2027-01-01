// The captain on the run deck after the muster. Its own story, so this copy carries none of the cabin's give tags.
// rlyeh_grade, rlyeh_lost_ids and the pq_*_beaten flags are scenario globals, written at the stamp.
// Best and middle: she gives the turn, and the player's yes lights the posts and starts the fight (v_turned).
// A post is green when its person is an innocent the player neither locked up nor handed over (not beaten, not lost).
// Full and fed: no fight; the player's choice sets r_lost_go, the handler's mapping starts the lost ram, and its end
// sets the closing (r_closing).
VAR rlyeh_grade = ""
VAR rlyeh_lost_ids = ""
// Stamped with the grade: true when no cultist was stopped.
VAR r_none_stopped = false
VAR pq_solheim_beaten = false
VAR pq_brooks_beaten = false
VAR pq_bell_beaten = false
VAR pq_ito_beaten = false
VAR pq_karimi_beaten = false
VAR v_turned = false
VAR v_cthulhu_down = false
// Synced scenario global: the closing. The handler's mappings set it too after the fight; both mean the same thing.
VAR r_closing = false
// Synced scenario global: the player chose to watch (full and fed); the handler's mappings start the lost ram on it.
VAR r_lost_go = false
VAR v_lamp_lookout = ""
VAR v_lamp_sonar = ""
VAR v_lamp_radio = ""
VAR v_lamp_engine = ""
VAR v_lamp_wheel = ""
// Local: the full order has been given once; from then on she gives the short one.
VAR r_order_heard = false
// RY37: nobody stopped (full grade only). The lost ram is over (v_lost_done, the fight's own global); the ship is still
// moored to the city until the player cuts the line (r_cast_off, synced). The handler's mappings start the closing on it.
VAR v_lost_done = false
VAR r_cast_off = false
// Synced: the player answered "Not yet."; her mapping reminds them 15 s later.
VAR r_cast_wait = false

=== start ===
{
- rlyeh_grade == "best" or rlyeh_grade == "middle":
    -> turn
- rlyeh_grade == "full" and r_none_stopped and r_lost_go and v_lost_done and not r_cast_off:
    -> cast_off
- r_lost_go:
    Captain Abena Owusu: There's nothing more we can do now.
    + [Leave her. #kind:leave]
        #exit_conversation
        -> start
- rlyeh_grade == "full" and r_none_stopped:
    Captain Abena Owusu: You didn't stop a single cultist. Stay by me.
    -> lost
- rlyeh_grade == "full":
    Captain Abena Owusu: Too few of the right people are at the posts. Stay by me.
    -> lost
- rlyeh_grade == "fed":
    Captain Abena Owusu: Don't look at the island. Stay close to me.
    -> lost
- else:
    Captain Abena Owusu: The muster's done. Stay close.
    + [Leave her. #kind:leave]
        #exit_conversation
        -> start
}

=== turn ===
{
- v_cthulhu_down:
    Captain Abena Owusu: He's under, and the door's shut. Stay with me while it settles.
    + [Leave her. #kind:leave]
        #exit_conversation
        -> start
- v_turned:
    Captain Abena Owusu: Take the wheel. Head straight at him. Full ahead when he's low, not while he's up.
    + [On my way. #kind:leave]
        Captain Abena Owusu: Go. #exit_conversation
        -> start
- r_order_heard:
    Captain Abena Owusu: He's coming up. Take the wheel, full ahead when he's low.
    -> choose
- rlyeh_grade == "best":
    Captain Abena Owusu: Thank you. Everyone we can trust is at a post.
    -> order
- else:
    Captain Abena Owusu: Not a clean morning. We're short of hands at the posts.
    -> order
}

= order
~ r_order_heard = true
Captain Abena Owusu: He's coming up. We ram him. Take the wheel, head straight at him, and go full ahead when he's low.
-> choose

= choose
+ [Take the wheel. #kind:say]
    -> lamps
+ [Not yet. #kind:leave]
    Captain Abena Owusu: Then be quick. He won't wait. #exit_conversation
    -> start

= lamps
{ not pq_karimi_beaten and not (rlyeh_lost_ids ? "karimi"):
    #set_global:v_lamp_lookout:green
    ~ v_lamp_lookout = "green"
}
{ not pq_bell_beaten and not (rlyeh_lost_ids ? "bell"):
    #set_global:v_lamp_sonar:green
    ~ v_lamp_sonar = "green"
}
{ not pq_ito_beaten and not (rlyeh_lost_ids ? "ito"):
    #set_global:v_lamp_radio:green
    ~ v_lamp_radio = "green"
}
{ not pq_brooks_beaten and not (rlyeh_lost_ids ? "brooks"):
    #set_global:v_lamp_engine:green
    ~ v_lamp_engine = "green"
}
{ not pq_solheim_beaten and not (rlyeh_lost_ids ? "solheim"):
    #set_global:v_lamp_wheel:green
    ~ v_lamp_wheel = "green"
}
~ v_turned = true
Captain Abena Owusu: Good. Now go. #set_global:v_turned:true #exit_conversation
-> start

// RY37: offered only when nobody was stopped and the lost ram has played. Opened by the captain's own mapping on the
// ram's end, and again from start whenever the player talks to her, until the line is cut.
=== cast_off ===
{
- r_cast_wait:
    Captain Abena Owusu: He's still pulling us down. Cut that line, now.
- else:
    Captain Abena Owusu: We're still moored to the city, and he's dragging it under. Cut the line, or we go down with it.
}
+ [Cut the line. #kind:say]
    ~ r_cast_off = true
    Captain Abena Owusu: Good. Now hold on tight. #set_global:r_cast_off:true #exit_conversation
    -> start
+ [Not yet. #kind:leave]
    ~ r_cast_wait = true
    Captain Abena Owusu: Don't be long about it. #set_global:r_cast_wait:true #exit_conversation
    -> start

=== lost ===
+ [Watch the island. #kind:say]
    ~ r_lost_go = true
    Captain Abena Owusu: Hold on to the rail. #set_global:r_lost_go:true #exit_conversation
    -> start
+ [Leave her. #kind:leave]
    #exit_conversation
    -> start
