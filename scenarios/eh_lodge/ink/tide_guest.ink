// T5 tide events: a guest goes missing (tideEvents pool "guest"). Mrs Penrose, an extra and never a suspect, stands on the
// terrace with a lure note. Her two later records sit in the bar (safe, or carried in hurt), with the townsmen who bring her.
// Written here: tide_guest_safe (talked down; also completes the hidden task tide_guest_fixed, which the server reads as
// handled) and tide_guest_left (let go: the pool's lostTo, so the server writes the cost at once).
VAR tide_guest_safe = false // Synced scenario global
VAR tide_guest_left = false // Synced scenario global
VAR tide_guest_cost = false // Synced scenario global (server: the deadline passed or she was let go)
VAR met = false
VAR pushed = false
VAR asked_alone = false
VAR asked_rush = false

=== start ===
{ tide_guest_safe:
    Mrs Penrose: I'm going in now. Thank you.
    -> END
}
{ tide_guest_left || tide_guest_cost:
    Mrs Penrose: I can't stop. I've got to get to the boathouse.
    -> END
}
{ pushed:
    Mrs Penrose: I've not changed my mind. I'm going once I've got my breath back.
    -> choices
}
{ met:
    Mrs Penrose: Still here. I can't make up my mind.
    -> choices
}
~ met = true
Mrs Penrose: Oh, you made me jump. Are you staying at the lodge?
Mrs Penrose: I've had a note. Listen.
Mrs Penrose: "Your sister's boat is in trouble off the point. Come to the boathouse now. Come alone and tell nobody."
Mrs Penrose: It's signed J. Trevail, the boatman.
-> choices

=== choices ===
* [Who brought you the note?]
    Mrs Penrose: It was under my door. I never saw who left it.
    -> choices
* [Why would a boatman want you on your own?]
    ~ asked_alone = true
    Mrs Penrose: I don't know. Maybe he doesn't want a fuss.
    Mrs Penrose: Though a boat in trouble is a fuss already, isn't it?
    -> choices
* [If her boat's in trouble, why not ring the coastguard?]
    ~ asked_rush = true
    Mrs Penrose: It said now, and I didn't stop to think.
    Mrs Penrose: The coastguard would be far quicker than me, wouldn't they?
    -> choices
+ {asked_alone && asked_rush} [Alone, in a rush, tell nobody. That's a trap. Ring your sister.]
    -> talked_down
+ [Don't be daft. Get back inside.]
    -> pushed_back
+ [It's your sister. You'd better go.]
    -> let_go
+ [I'll leave you to think.]
    Mrs Penrose: All right. Don't be long, though.
    -> END

=== talked_down ===
// A chat closed at the choices resumes there, past the check in start.
{ tide_guest_left || tide_guest_cost:
    Mrs Penrose: I can't stop. I've got to get to the boathouse.
    -> END
}
Mrs Penrose: You're right. Nobody honest says tell nobody.
Mrs Penrose: I'll go in and ring her from the bar. Thank you. #complete_task:tide_guest_fixed #set_global:tide_guest_safe:true
-> END

=== pushed_back ===
~ pushed = true
Mrs Penrose: Daft, am I? That's my sister out there.
Mrs Penrose: I'll make up my own mind, thank you.
-> END

=== let_go ===
Mrs Penrose: Yes. Yes, I'd better. I'll be quick. #set_global:tide_guest_left:true
-> END

=== inside ===
Mrs Penrose: I rang my sister. She's been at home all evening. There was never any boat.
Mrs Penrose: Somebody wanted me down there on my own. Thank you for stopping me.
-> END

=== hurt ===
Mrs Penrose: There was nobody at the boathouse. Somebody hit me from behind and took my bag.
Mrs Penrose: My sister was at home all along. I should have rung her.
-> END

=== townsman ===
Townsman: She'll mend. Get someone to sit with her.
-> END
