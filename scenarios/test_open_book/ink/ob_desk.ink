// Test fixture (ca03 Part C): the parcel desk clerk of an open-book call. Plain test text, not a mission.
// Shape: ask_X (the question) -> X_menu (choices only); hold_X (hold line + lookup tag) -> X_menu.
// Write the pipe in the tag as \| (inklecate rejects a bare |). X_menu holds no pretext_say, pretext_ask or lines, so the forced re-run after a look-up never re-fires the tag.
EXTERNAL pretext_say(utterance_id)
EXTERNAL pretext_ask(ask_id)
VAR ob_orla_influence = 0
VAR pretext_who_name = ""
VAR pretext_who_value = ""
VAR pretext_team_name = ""
VAR pretext_team_value = ""
VAR pretext_manager_name = ""
VAR pretext_manager_value = ""

=== function pretext_say(utterance_id) ===
~ return 0

=== function pretext_ask(ask_id) ===
~ return 0

=== start ===
Parcel desk, Orla speaking. How can I help?
-> open_menu

=== open_menu ===
+ {pretext_who_name != ""} [Morning, it's {pretext_who_name}, I'm locked out of my account.]
    -> say_open
+ [Never mind.]
    No problem.
    -> END

=== say_open ===
~ temp band = pretext_say("open_locked_out")
{ band >= 3:
    -> END
}
{ pretext_who_value == "tomas_full":
    Sorry to hear that. Bear with me.
    -> ask_team
- else:
    I can't find anyone under that name.
    -> open_menu
}

=== ask_team ===
Which team are you in?
-> team_menu

=== team_menu ===
+ [One second…]
    -> hold_team
+ {pretext_team_value != ""} [I'm in {pretext_team_name}.]
    -> say_team

=== hold_team ===
Sure, take your time. # lookup:team\|Which team are you in?
-> team_menu

=== say_team ===
~ temp band = pretext_say("give_team")
{ band >= 3:
    -> END
}
{ pretext_team_value == "dispatch":
    Dispatch, yes. That's what the directory shows.
    -> ask_manager
- else:
    { band >= 2:
        That's not it either. If the next one's wrong too, I'll have to stop.
    - else:
        That's not what I have here.
    }
    -> ask_team
}

=== ask_manager ===
And who's your manager?
-> manager_menu

=== manager_menu ===
+ [One second…]
    -> hold_manager
+ {pretext_manager_value != ""} [My manager's {pretext_manager_name}.]
    -> say_manager

=== hold_manager ===
Of course, I'll wait. # lookup:manager\|Who is your manager?
-> manager_menu

=== say_manager ===
~ temp band = pretext_say("give_manager")
{ band >= 3:
    -> END
}
{ pretext_manager_value == "mara_full":
    Thanks, I can see your manager on file.
    -> ask_reset
- else:
    { band >= 2:
        That's not it either. If the next one's wrong too, I'll have to stop.
    - else:
        That's not what I have here.
    }
    -> ask_manager
}

=== ask_reset ===
That all matches. Shall I reset it?
-> reset_menu

=== reset_menu ===
+ [Yes, please reset my password.]
    -> say_reset

=== say_reset ===
~ temp result = pretext_ask("reset_password")
{ result:
- 1:
    All done, it's reset. Your temporary password is on its way.
    -> END
- 2:
    I'll need your team and your manager first.
    -> ask_team
- else:
    I'm going to stop there. I'll ring you back on the number we hold.
    -> END
}
