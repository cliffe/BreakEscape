// Eldritch Hacker lodge. Prof. Harriet Quayle on the phone (SE-K calls, 1 Jan 2027). inRoom ded_l_quayle.
// She RESISTS: the chair does no business by telephone and checks anything that asks things of her (her portal
// bio says as much). Fixed by character, the same in every deal. Gives a neutral note only; every end is friendly.
// No researched line: she has no noted public fact (gap, see DRAFT.md). Reads no deal fact.
// Sticky choices behind flags (a reload keeps variables, not read counts): a failed pretext stays spent and the
// answered library question stays gone on later calls. A later call gets its own greeting.
VAR ded_l_quayle_cold = false // Synced scenario global: the Cold band
VAR pq_ded_l_quayle_beaten = false // Synced scenario global: fought (read only together with _wronged)
VAR pq_ded_l_quayle_wronged = false // Synced scenario global: fought (read only together with _beaten)
VAR pq_ded_l_quayle_lost = false // Synced scenario global: the player lost a fight with them
VAR quayle_call_said_office = false // Contact-local, never reset: the pretext failed
VAR quayle_call_said_speaker = false // Contact-local, never reset: the pretext failed
VAR quayle_call_said_library = false // Contact-local, never reset: she answered it
VAR quayle_call_noted = false // Contact-local, never reset: the call's note was added once
VAR quayle_call_rang = false // Contact-local, never reset: a call got past the greeting before

=== start ===
+ [(Close.)]
    #exit_conversation
    -> start

=== quayle_call ===
// lint: call-knot
// Refusal after a fight: the player lost it (_lost), or wronged them. After _beaten the contact's `when` gives
// "No answer" before this knot runs; _beaten stays here as a backstop.
{ pq_ded_l_quayle_beaten or pq_ded_l_quayle_wronged or pq_ded_l_quayle_lost:
    After that fight? I have nothing to say to you, on the telephone or off it.
    #exit_conversation
    -> DONE
}
{ ded_l_quayle_cold:
    I don't like what I've heard of you tonight, or seen. Good night.
    #exit_conversation
    -> DONE
}
{
- quayle_call_said_office or quayle_call_said_speaker:
    Harriet Quayle. You rang a little while ago. What is it now?
- quayle_call_rang:
    Harriet Quayle. Hello again. What can I do for you?
- else:
    Harriet Quayle speaking.
}
~ quayle_call_rang = true
-> menu

= menu
+ {not quayle_call_said_office} [It's the lodge office. We need to check a few of your details.]
    ~ quayle_call_said_office = true
    // The bridge's addNote does not merge duplicates: the note goes in on the first call only.
    { quayle_call_noted:
        Then you'll have them on file already. Anything else can wait until I'm in front of you.
    - else:
        ~ quayle_call_noted = true
        Then you'll have them on file already. Anything else can wait until I'm in front of you. #add_note:Harriet Quayle, on the phone\|Won't confirm anything over the phone. Wants to see who she's talking to.
    }
    -> menu
+ {not quayle_call_said_speaker} [The speaker's asking for you. Could you come down?]
    ~ quayle_call_said_speaker = true
    Then he can come to me. I've done those stairs once tonight.
    -> menu
+ {not quayle_call_said_library} [I'm the new guest. Could I come and see the library?]
    ~ quayle_call_said_library = true
    You may. I don't give tours down a telephone, but I do give them.
    -> menu
+ [Sorry to bother you.]
    No bother at all. Good night.
    #exit_conversation
    -> DONE
