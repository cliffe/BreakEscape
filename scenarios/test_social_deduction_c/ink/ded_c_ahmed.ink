// Fixture C, "Safe house" (deduction plan §9.3, §7.1, §7.2): Tariq Ahmed (he), a field contact and a
// witness. Charged topics: gossip, press and door (a progress ask). The answer comes first, then
// the cost: the first question is free, each later one costs 15 (charge). A clue topic asked while
// wary gets the same vague line every time, grants nothing and costs nothing. The door is refused
// while wary (no cost). The kind word gives +20 once. Small talk is free and grants nothing.
// Truth only: each grant sits on a line that is true whatever his motive. The kit grant is on a
// Narrator: line (what the player sees); the gossip is a third party's word on Baptiste.
// Each grant is followed by one more line before the hub, so a guard reads the granted fact (§7.1).
// Tone parity (§7.1): one guarded line (home), one warm line (the kind word), nothing about a plan,
// a payer or a threat. Resting point: the goodbye parks at hub.topics; a re-talk re-enters `hub`,
// which says a fresh line first.
EXTERNAL se_influence(delta, reason)
VAR se_intel_c_ahmed_kit_1 = false
VAR se_intel_c_baptiste_travel = false
VAR ded_c_ahmed_influence = 0
VAR ded_c_ahmed_questions = 0
VAR ded_c_ahmed_wary = false
VAR ded_c_ahmed_kind_given = false
VAR c_keycard_revoked = false
VAR c_bedroom_opened = false // Synced scenario global
VAR c_comms_locked = false
VAR asked_home = false

=== function se_influence(delta, reason) ===
// Fallback only: the real binding does the work.
~ return 0

=== start ===
Tariq Ahmed: You must be the new one. The kettle's just boiled, and the mugs are by the sink.
-> hub.topics

=== hub ===
{ ded_c_ahmed_wary:
    Tariq Ahmed: Still here? I was about to start on dinner.
- else:
    Tariq Ahmed: Back again? Pull up a chair.
}
-> topics

= topics
+ {not se_intel_c_ahmed_kit_1} [Show me your kit.] -> show_kit
+ {not se_intel_c_baptiste_travel} [Has Baptiste been out to the quarry?] -> gossip
+ [Where were you the night of the leak?] -> press
+ {c_keycard_revoked and not c_bedroom_opened} [Can you open the bedroom for me?] -> door
+ {not asked_home} [Where's home for you?] -> home
+ {not ded_c_ahmed_kind_given} [Thanks for keeping the kettle on.] -> kind_word
+ {not c_comms_locked} [Ask Ahmed to wait in the comms room.] -> wait_ask
+ [I'll let you get on.] -> leave

=== show_kit ===
Narrator: He sets a SAFETYNET phone on the table. #grant_fact:c_ahmed_kit_1
Tariq Ahmed: That's the work phone. Nothing exciting on it.
-> hub.topics

=== gossip ===
{ ded_c_ahmed_wary:
    -> wary
}
Tariq Ahmed: Baptiste has never been out to the quarry. She doesn't drive, and I'd have had to take her. #grant_fact:c_baptiste_travel
~ se_intel_c_baptiste_travel = true
Tariq Ahmed: She did grumble about my soup, mind. Said I'd over-salted it. I hadn't.
-> charge

=== press ===
// Charged, grants nothing, repeatable: the way a pushy player turns him wary.
{ ded_c_ahmed_wary:
    -> wary
}
Tariq Ahmed: At the stove, mostly. Dinner doesn't cook itself. Why, what have you heard?
-> charge

=== wary ===
Narrator: He's stopped meeting your eye.
Tariq Ahmed: I think I've said all I'm going to. Ask someone else.
-> hub.topics

=== door ===
{ ded_c_ahmed_wary:
    Narrator: He doesn't get up.
    Tariq Ahmed: Not now. I've done enough for you tonight. Try someone else.
    -> hub.topics
}
Tariq Ahmed: Locked out? Hang on. There, it's open. #unlock_door:c_bedroom #set_global:c_bedroom_opened:true
~ c_bedroom_opened = true
Tariq Ahmed: Don't make a habit of it.
-> charge

=== charge ===
~ ded_c_ahmed_questions += 1
{ ded_c_ahmed_questions > 1:
    ~ se_influence(-15, "pressed")
}
{ ded_c_ahmed_wary:
    Tariq Ahmed: You ask a lot of questions for a house guest.
}
-> hub.topics

=== home ===
~ asked_home = true
Tariq Ahmed: I don't talk about home. It only makes me miss it.
-> hub.topics

=== kind_word ===
~ ded_c_ahmed_kind_given = true
~ se_influence(20, "kind_word")
Tariq Ahmed: Somebody has to. You're welcome to the last of the biscuits, too.
-> hub.topics

=== wait_ask ===
// The confirm (newcomer playtest): the hub choice only asks; the act is the second choice here,
// after the safe one, and names the person and the cost. Same shape for all three contacts.
Narrator: Sending Ahmed to wait is a call against him. He leaves the case and won't be back to help you.
Narrator: If he turns out to be clean, HaX can still let him go, until the comms room is locked.
+ [Not yet. Keep talking.]
    Narrator: You leave it for now.
    -> hub.topics
+ [Send Ahmed to wait. He won't be back to help.] -> wait_comms

=== wait_comms ===
Tariq Ahmed: The comms room? Fine. I'll take a book.
#set_global:c_waiting_ded_c_ahmed:true
#remove_npc
#exit_conversation
Narrator: He goes through, and the door shuts behind him.
-> hub.topics

=== leave ===
Tariq Ahmed: Shout if you want a brew. #exit_conversation
-> hub.topics
