// SC3 "Hot Desk": Dario Pike, freelance developer (an asker). Per SC3_CASE_SHEET.md 11.1, 11.2 and 19.
// Identical shape to Halloway's. The code 4417 is said only inside { sc3_developer_asked: } blocks. His
// reward (the reception drawer, the tip) and its price (the day pass) come from the server, not from ink.
VAR deduction_closed = false
VAR se_intel_sc3_developer_desk = false
VAR deduction_favour_sc3_developer = false
// Synced scenario global.
VAR sc3_drawer_open = false
// Synced scenario global.
VAR deduction_favour_sc3_manager = false
// Synced scenario global.
VAR sc3_pass_off = false
// Synced scenario global.
VAR sc3_developer_asked = false
// Synced scenario global.
VAR sc3_has_charger_box = false
// Synced scenario global.
VAR sc3_cupboard_tried = false

=== start ===
Dario Pike: Hi. Headphones are on, but I can still hear you. Mostly. Wave if it's important.
{ sc3_developer_asked and not deduction_favour_sc3_developer and not deduction_closed:
    { sc3_drawer_open or deduction_favour_sc3_manager:
        Dario Pike: Got a minute? I still need my charger back. Ask me about it.
    - else:
        Dario Pike: Still after the parcel book? I can help with that. Ask me about my charger.
    }
}
-> hub.topics

=== hub ===
Dario Pike: Oh, hello again. The build's running, so I'm all yours for about four minutes.
{ sc3_developer_asked and not deduction_favour_sc3_developer and not deduction_closed:
    Dario Pike: Still got a minute for my charger? Ask me about it.
}
-> topics

= topics
+ {sc3_cupboard_tried and se_intel_sc3_developer_desk and not sc3_developer_asked and not deduction_favour_sc3_developer and not deduction_closed} [Need a hand with anything?] -> ask_favour
+ {sc3_developer_asked and not deduction_favour_sc3_developer} [What was it you needed?] -> code_again
+ {sc3_developer_asked and sc3_has_charger_box and not deduction_favour_sc3_developer and not deduction_closed} [Here's your box from locker 3.] -> hand_over
+ [Seen anything odd on the post shelf?] -> ask_shelf
+ [What are you building?] -> ask_own
+ [Leave it there.] -> leave

=== ask_shelf ===
Dario Pike: Not really. Headphones on, eyes on the screen. I don't watch shelves.
Dario Pike: Rule of mine: what's not on my desk is not my problem.
Dario Pike: Ask the parcel book. It's in the reception drawer, and the master key's on the IT cupboard hook.
-> hub.topics

=== ask_own ===
Dario Pike: A game, at weekends. You keep a lighthouse and steer ships off the rocks. Sounds relaxing. It isn't.
Dario Pike: Nobody has finished it yet. Including me, and I wrote it.
Dario Pike: Not that I've touched it this week. Desk 7, headphones on, client crunch.
-> hub.topics

=== ask_favour ===
~ sc3_developer_asked = true
Dario Pike: Now you mention it, yes. My charger's still in locker 3. The latch never catches. #set_global:sc3_developer_asked:true
{ sc3_has_charger_box:
    { sc3_drawer_open or deduction_favour_sc3_manager:
        Dario Pike: Oh, you've got it already! Hand it over and I'll owe you one.
    - else:
        Dario Pike: Oh, you've got it already! Hand it over and I'll get the reception drawer opened.
        Dario Pike: The parcel book's in there.
    }
- else:
    { sc3_drawer_open or deduction_favour_sc3_manager:
        Dario Pike: Bring it back and I'll owe you one.
    - else:
        Dario Pike: Bring it back and I'll get the reception drawer opened for you. The parcel book's in there.
    }
}
{ not sc3_pass_off:
    Dario Pike: Mind, you'd be in on my say-so then, so building IT would cancel any day pass of yours.
}
{ sc3_developer_asked:
    Dario Pike: The locker-room code is 4417. The lockers are along the back wall.
}
-> hub.topics

=== code_again ===
{ sc3_developer_asked:
    { sc3_drawer_open or deduction_favour_sc3_manager:
        Dario Pike: My charger. It's in locker 3, locker room, code 4417. Bring it back and I'll owe you one.
    - else:
        Dario Pike: My charger. It's in locker 3, locker room, code 4417. Bring it back and I'll get the parcel book's drawer opened.
    }
    { not sc3_pass_off:
        Dario Pike: Mind, you'd be in on my say-so then, so building IT would cancel any day pass of yours.
    }
}
-> hub.topics

=== hand_over ===
Narrator: You take it out. Have you checked Dario Pike?
Narrator: Hand it over and you'll see everything about Dario Pike.
{ not sc3_pass_off:
    Narrator: Building IT will cancel your day pass.
}
Narrator: If Dario Pike is the Collector, this helps the drop. Hand it over now?
+ [Not yet.] -> hub.topics
+ {sc3_developer_asked and sc3_has_charger_box and not deduction_favour_sc3_developer and not deduction_closed} [Hand it over. I can't take this back.] -> favour_done

=== favour_done ===
Narrator: You hand it over. #deduction_favour
Dario Pike: Cheers! You've saved my battery and my afternoon.
{ sc3_drawer_open or deduction_favour_sc3_manager:
    Dario Pike: I owe you one, then.
- else:
    Dario Pike: The reception drawer's open now. The parcel book's in there.
}
-> hub.topics

=== leave ===
Dario Pike: Right. Back to the build. Fingers crossed. #exit_conversation
-> hub.topics
