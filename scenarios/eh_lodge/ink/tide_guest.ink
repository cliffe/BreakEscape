// T5 tide events: a guest goes missing (tideEvents pool "guest"). Mrs Tregear, an extra and never a suspect, stands on the
// terrace with a lure note. Her two later records sit in the bar (safe, or carried in hurt), with the townsmen who bring her.
// Written here: tide_guest_safe (talked down; also completes the hidden task tide_guest_fixed, which the server reads as
// handled) and tide_guest_left (let go: the pool's lostTo, so the server writes the cost at once).
VAR tide_guest_safe = false // Synced scenario global
VAR tide_guest_left = false // Synced scenario global
VAR tide_guest_cost = false // Synced scenario global (server: the deadline passed or she was let go)
VAR met = false
VAR pushed = false
VAR asked_note = false
VAR asked_alone = false
VAR asked_rush = false

=== start ===
{ tide_guest_safe:
    Mrs Tregear: I'm going in now. Thank you.
    -> END
}
{ tide_guest_left:
    Mrs Tregear: I can't stop. I've got to get to the boathouse.
    -> END
}
{ tide_guest_cost: -> late }
{ pushed:
    Mrs Tregear: I've not changed my mind. I'm going once I've got my breath back.
    -> choices
}
{ met:
    Mrs Tregear: Still here. I can't make up my mind.
    -> choices
}
~ met = true
Mrs Tregear: Oh, you made me jump. Are you staying at the lodge?
Mrs Tregear: I've had a note. Listen.
Mrs Tregear: "Your sister's boat is in trouble off the point. Come to the boathouse now. Come alone and tell nobody."
Mrs Tregear: It's signed J. Trevail, the boatman.
-> choices

=== choices ===
{ tide_guest_cost && not tide_guest_left: -> late }
* {not asked_note} [Who brought you the note? #kind:ask]
    ~ asked_note = true
    Mrs Tregear: It was under my door. I never saw who left it.
    -> choices
* {not asked_alone} [Why would a boatman want you on your own? #kind:ask]
    ~ asked_alone = true
    Mrs Tregear: I don't know. Maybe he doesn't want a fuss.
    Mrs Tregear: Though a boat in trouble is a fuss already, isn't it?
    -> choices
* {not asked_rush} [If her boat's in trouble, why not ring the coastguard? #kind:ask]
    ~ asked_rush = true
    Mrs Tregear: It said now, and I didn't stop to think.
    Mrs Tregear: The coastguard would be far quicker than me, wouldn't they?
    -> choices
+ {asked_alone && asked_rush} [Alone, in a rush, tell nobody. That's a trap. Ring your sister. #kind:say]
    -> talked_down
+ [Don't be daft. Get back inside. #kind:say]
    -> pushed_back
+ [It's your sister. You'd better go. #kind:say]
    -> let_go
+ [I'll leave you to think. #kind:leave]
    Mrs Tregear: All right. Don't be long, though.
    -> END

=== talked_down ===
// A chat closed at the choices resumes there, past the check in start.
{ tide_guest_left:
    Mrs Tregear: I can't stop. I've got to get to the boathouse.
    -> END
}
{ tide_guest_cost: -> late }
Mrs Tregear: You're right. Nobody honest says tell nobody.
Mrs Tregear: I'll go in and ring her from the bar. Thank you. #complete_task:tide_guest_fixed #set_global:tide_guest_safe:true
-> END

=== pushed_back ===
{ tide_guest_cost: -> late }
~ pushed = true
Mrs Tregear: Daft, am I? That's my sister out there.
Mrs Tregear: I'll make up my own mind, thank you.
-> END

=== let_go ===
{ tide_guest_cost: -> late }
Mrs Tregear: Yes. Yes, I'd better. I'll be quick. #set_global:tide_guest_left:true
-> END

// Time ran out while she was being talked to (the server's deadline; she was not sent).
=== late ===
Mrs Tregear: There's the boathouse bell. I've taken too long, and now I'm late. I have to go.
-> END

=== inside ===
Mrs Tregear: I rang my sister. She's been at home all evening. There was never any boat.
Mrs Tregear: Somebody wanted me down there on my own. Thank you for stopping me.
-> END

=== hurt ===
Mrs Tregear: There was nobody at the boathouse. Somebody hit me from behind and took my bag.
Mrs Tregear: My sister was at home all along. I should have rung her.
-> END

=== townsman ===
Townsman: She'll mend. Get someone to sit with her.
-> END
