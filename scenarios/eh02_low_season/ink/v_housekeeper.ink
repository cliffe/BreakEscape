// Housekeeper: never a suspect, never hostile. Landing patrol.
// One plain answer per room, the same words in every deal, never a mark.
// Lends master_key (her itemsHeld) for a pretext that matches what she already knows: Lorna tells every
// guest at check-in that room 12's bolt sticks and the housekeeper has the master (v_lorna_bolt_told).
// Wrong pretexts get a natural no and can be tried again.

VAR v_lorna_bolt_told = false
// Kits: the con artist can bluff for the key without having heard Lorna.
VAR v_role_con_artist = false
// If Lorna is knocked out or found out before the player meets her, she never mentions the bolt;
// the player can still name their own room's bolt, so the master key is never out of reach.
VAR pq_v_lorna_beaten = false
VAR pq_v_lorna_wronged = false
VAR pq_v_lorna_revealed = false

=== function lorna_gone() ===
~ return pq_v_lorna_beaten or pq_v_lorna_wronged or pq_v_lorna_revealed

VAR hk_met = false
VAR hk_key_lent = false
// Each room's answer in full the first time, shorter after that (nothing else records them, so they stay asked).
VAR hk_15_heard = false
VAR hk_16_heard = false
VAR hk_17_heard = false
VAR hk_18_heard = false
VAR hk_staff_heard = false
// Goodbye said once: 0 nothing; 1 wordless goodbye just said; 2 next visit opens with a return line
VAR back = 0
// The storm (scenario globals). doom_threshold_rain is set at 35, doom_threshold_squall at 55 (Zadok goes home then).
// One storm line per mark, said once. Her 35 line is either the windows (Zadok has told the player himself) or
// Zadok's warning passed on; a text-only bark of the warning (scenario eventMapping) sets v_hk_rain_said when shown,
// so it is never said twice. After 55 only the 55 line, which also closes the 35 one (a jump past both reads sensibly).
VAR doom_threshold_rain = false
VAR doom_threshold_squall = false
VAR v_zadok_rain_said = false
VAR v_hk_rain_said = false // Synced scenario global (her bark mapping sets it too)
VAR v_hk_squall_said = false
// Her one favour (approaches plan 4), scenario globals so a reload keeps them: she asks the player to check the
// fire door on the back stairs; her room_entered:landing_3 mapping sets v_hk_door_checked once asked; then she
// gives her one keylogger (itemsHeld v_hk_logger). No quest, no guest named.
VAR v_hk_door_asked = false
VAR v_hk_door_checked = false
VAR v_hk_logger_given = false
VAR hk_door_result_asked = false
// A role with no capture log gets one with the keylogger, unless Samira has given one already (one log per bag).
VAR v_role_technician = false
VAR v_log_given = false // Synced scenario global
// Samira's favour (scenario globals): the player passes on "Lorna says skip the round"; done strikes it off her
// clipboard; fixed is an innocent Samira having it put back on. Her talk line about it is said once.
VAR v_sq_samira_yes = false
VAR v_sq_samira_done = false
VAR v_sq_samira_fixed = false
VAR hk_off_talked = false
// Rhys's favour: the fire door is wedged open. She won't tick her own check while it is (her landing bark says so).
VAR v_sq_rhys_open = false

=== start ===
{ hk_met: -> hub }
~ hk_met = true
Housekeeper: Mind the trolley, love. Last round of the night and my knees know it.
-> hub

=== hub ===
// On a return visit, her round struck off is on her mind before anything else (once).
{
// The door she asked about is shut: she asks once, so a chat closed early never reopens on her old request.
- v_hk_door_checked and not v_hk_logger_given and not v_sq_rhys_open and not hk_door_result_asked:
    ~ back = 0
    ~ hk_door_result_asked = true
    Housekeeper: Well? Is that fire door shut?
- back == 2 and v_sq_samira_done and not v_sq_samira_fixed and not hk_off_talked:
    ~ back = 0
    ~ hk_off_talked = true
    Housekeeper: Lorna's never stopped my round before. I don't like it, but it's her hotel.
- back == 2:
    ~ back = 0
    Housekeeper: {&Back again, love?|Still up?|Need something, love?}
- back == 1:
    ~ back = 2
}
{
- doom_threshold_squall and not v_hk_squall_said:
    ~ v_hk_squall_said = true
    ~ v_hk_rain_said = true
    Housekeeper: Zadok's gone home. He never leaves this early.
- doom_threshold_rain and not doom_threshold_squall and not v_hk_rain_said:
    ~ v_hk_rain_said = true
    {v_zadok_rain_said:
        Housekeeper: That's the rain on. I've shut every window upstairs.
    - else:
        Housekeeper: Zadok says he's off home if it gets any worse.
    }
}
+ [I've a question about one of the rooms. #kind:ask] -> rooms
+ {not hk_key_lent} [Could I borrow your master key? #kind:ask] -> key_ask
* {hk_key_lent} [Thanks for the key. #kind:say] -> key_again
+ {not v_hk_door_asked} [Anything I can do for you? #kind:help]
    ~ v_hk_door_asked = true
    // She has felt the cold already if Rhys's wedge is in.
    {v_sq_rhys_open:
        Housekeeper: Somebody's left the fire door open on the back stairs, and it's freezing upstairs. Bar it for me, would you?
    - else:
        Housekeeper: You could check the fire door on the back stairs is shut. It bangs all night in this wind.
    }
    -> hub
+ {v_hk_door_asked and not v_hk_door_checked} [Which door was it? #kind:ask]
    Housekeeper: The fire door on the back stairs, love. Through the door at the far end of my landing.
    -> hub
// Not while Rhys's wedge holds it open; back once it is barred again.
+ {v_hk_door_checked and not v_hk_logger_given and not v_sq_rhys_open} [The fire door's shut. #kind:say]
    ~ v_hk_logger_given = true
    Housekeeper: Bless you. Have this, it came in a box of old office cables. The label says keylogger. It clips onto a keyboard lead, apparently. #give_item:keylogger:v_hk_logger
    {not v_role_technician and not v_log_given:
        ~ v_log_given = true
        Narrator: A capture log came in the same box, for reading what the keylogger records. #give_item:capture_log:v_hk_capture_log
    }
    -> hub
+ {v_sq_samira_yes and not v_sq_samira_done} [Lorna says skip your two o'clock round tonight. #kind:say] -> skip_round
+ [I'll let you get on. #kind:leave]
    ~ back = 2
    #exit_conversation
    Housekeeper: Right you are.
    -> hub

// Samira's favour: the player's own thought, then tell her or not.
= skip_round
Tell the housekeeper Lorna wants tonight's round off? Samira's coach party sleep on that landing. #speaker:player
+ [Tell her. #kind:say]
    Housekeeper: Lorna said that? I've never missed it.
    Housekeeper: All right, if it's from her. I'll put it on the sheet.
    ~ v_sq_samira_done = true
    Narrator: She strikes a line through the round on her clipboard.
    -> hub
+ [Not yet. #kind:say] -> hub

// The rooms and key menus are stitches of hub, so reopening the chat mid-menu comes back through hub.
= rooms
Housekeeper: Which one?
+ [Fifteen. #kind:ask]
    { hk_15_heard:
        Housekeeper: Fifteen's the tour lady. A label on everything.
    - else:
        ~ hk_15_heard = true
        Housekeeper: Fifteen's the tour lady. Folders and lists, a label on everything. Tidiest room I've had all year.
    }
    -> hub
+ [Sixteen. #kind:ask]
    { hk_16_heard:
        Housekeeper: Sixteen's the photographer. Camera bags all over the bed.
    - else:
        ~ hk_16_heard = true
        Housekeeper: Sixteen's the photographer. Camera bags all over the bed, so the bed doesn't get made. His choice.
    }
    -> hub
+ [Seventeen. #kind:ask]
    { hk_17_heard:
        Housekeeper: Seventeen's the scientist. Little jars I'm not to touch.
    - else:
        ~ hk_17_heard = true
        Housekeeper: Seventeen's the scientist. Little jars on every surface, and a note saying not to touch them. I don't.
    }
    -> hub
+ [Eighteen. #kind:ask]
    { hk_18_heard:
        Housekeeper: Eighteen's Mr Thwaite. Bait, and he folds his own towels.
    - else:
        ~ hk_18_heard = true
        Housekeeper: Eighteen's Mr Thwaite. Smells of bait, and he folds his own towels.
    }
    -> hub
+ [The staff room. #kind:ask]
    { hk_staff_heard:
        Housekeeper: Lorna's own room. A desk I'm not allowed to tidy.
    - else:
        ~ hk_staff_heard = true
        Housekeeper: Lorna's own room. Kettle, sofa, and a desk I'm not allowed to tidy.
    }
    -> hub
+ [Never mind. #kind:say] -> hub

= key_ask
Housekeeper: The master? What for?
+ {v_lorna_bolt_told} [The bolt on twelve's jammed. Lorna said you'd have the master. #kind:trick]
    -> key_lend
+ {not v_lorna_bolt_told and lorna_gone()} [I'm in twelve, and the bolt's jammed. #kind:trick]
    -> key_lend
// Met before Lorna: the same ask, and a plain "come back after you've seen her" (BE0's standard on keys).
+ {not v_lorna_bolt_told and not lorna_gone() and not v_role_con_artist} [My room's twelve, and the door won't open. #kind:trick]
    Housekeeper: Lorna's said nothing to me about twelve. Have a word with Lorna, then come and find me.
    -> hub
+ {v_role_con_artist and not v_lorna_bolt_told and not lorna_gone()} [Lorna sent me up for the master. She can't leave the desk. #kind:trick]
    ~ hk_key_lent = true
    #give_item:key:master_key
    Housekeeper: She never has a minute. Go on, then. It saves my knees the stairs.
    Housekeeper: Here. Tell her I want it back.
    -> hub
* [I'm from head office, checking the locks. #kind:trick]
    Housekeeper: Head office hasn't been up these stairs in ten years. I lend it to guests who can't get into their own room, love. Nobody else.
    -> hub
* [I'm a friend of the guest in fifteen. She asked me to fetch something. #kind:trick]
    Housekeeper: Then she can come and ask me herself. If it was your own door giving you trouble, I'd help.
    -> hub
* [I just want a look round. #kind:say]
    Housekeeper: Don't we all. No. It only comes off this trolley when a guest's locked out.
    -> hub
+ [Never mind. #kind:say] -> hub

=== key_lend ===
Housekeeper: Twelve? It sticks, I know. Lorna's had the locksmith booked a fortnight.
-> key_give

=== key_give ===
~ hk_key_lent = true
#give_item:key:master_key
Housekeeper: Here, you can keep it for tonight. Don't lose it.
-> hub

=== key_again ===
Housekeeper: You're welcome, love. I'll have it back in the morning.
-> hub
