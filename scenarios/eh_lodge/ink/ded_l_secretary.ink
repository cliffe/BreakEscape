// Eldritch Hacker lodge, "Members' Night" (EH_LODGE_PLAN rev 8.1, §2.3, §5.1, §6.3).
// Siobhan Doyle, secretary, in her office. A witness (koImmune). Her post is the closed office, so DL8
// does not count her (n15). Two witness topics, one per DeepOne holder, written alike and both free:
// Menon's and Oduya's DeepOne, each true and first-hand (she set the account up and has told Ravi off).
// She grants nothing else and gives no code (the key-safe code is only on her desk line, after the
// pretext, L3s). ded_l_secretary_wary is set by the scenario when she catches the player at her post.
// Resting point: hub.topics.
VAR ded_l_secretary_wary = false
VAR se_intel_lodge_menon_online = false // Synced scenario global
VAR se_intel_lodge_oduya_online = false // Synced scenario global
VAR siobhan_met = false
VAR siobhan_tide_noted = false
VAR siobhan_print_noted = false
VAR lodge_vestry_print = "" // Synced scenario global (c3r1 n4)
VAR doom_threshold_stirs = false // Synced scenario global (c3r1 J1)
VAR lodge_desk_code_given = false // Synced scenario global: set on the desk line when the key-safe code is given (m7)

=== start ===
// A reload restarts the story here: once met, go to hub for the right greeting (L3 R2-m2).
{ siobhan_met: -> hub }
~ siobhan_met = true
{ lodge_desk_code_given:
    Siobhan Doyle: Saltgate's engineer, are you? I hope the loop test went well.
}
Siobhan Doyle: Secretary's office. If you're after the loo, ask Gwen in the foyer. She'll point you.
-> hub.topics

=== hub ===
{ ded_l_secretary_wary:
    Siobhan Doyle: You've a habit of turning up where you shouldn't. Make it quick. #delivery: brisk, suspicious
- else:
    {
    - lodge_vestry_print == "lodge_print_c" and not siobhan_print_noted:
        ~ siobhan_print_noted = true
        Siobhan Doyle: The vestry log says I went in just now. I never set foot in it. Ravi's reader, I suppose.
    - doom_threshold_stirs and not siobhan_tide_noted:
        ~ siobhan_tide_noted = true
        Siobhan Doyle: The cellar's damp, the phones are crackling, and Ravi says it's fine. Still a normal Members' Night, apparently.
    - else:
        Siobhan Doyle: {&Back again? Go on, I've a minute.|You again. Quickly, now.|Yes? The minutes are piling up.}
    }
}
-> topics

= topics
+ {not siobhan_talk_night} [Busy night for the office?] -> siobhan_talk_night
+ {not se_intel_lodge_menon_online} [Who moderates the forum?] -> siobhan_menon
+ {not se_intel_lodge_oduya_online} [Does anyone share the forum login?] -> siobhan_oduya
+ [I'll let you get back to it.] -> siobhan_leave

=== siobhan_talk_night ===
Siobhan Doyle: Forty members, one door system, and a volunteer who installed it himself.
Siobhan Doyle: I've a confiscated notebook with Gwen and a forum password nobody will change. It's a normal Members' Night.
-> hub.topics

=== siobhan_menon ===
Siobhan Doyle: Ravi posts as DeepOne. I set the account up for him myself. #grant_fact:lodge_menon_online
~ se_intel_lodge_menon_online = true
Siobhan Doyle: A moderator's handle should be boring. That one came with the forum, and nobody will change it.
-> hub.topics

=== siobhan_oduya ===
Siobhan Doyle: Delphine posts her sale notices as DeepOne{se_intel_lodge_menon_online: too}. Ravi lent her the login, and I've told him off twice. #grant_fact:lodge_oduya_online
~ se_intel_lodge_oduya_online = true
Siobhan Doyle: One login, two people. Nobody knows who wrote what. That's exactly why we don't share them.
-> hub.topics

=== siobhan_leave ===
Siobhan Doyle: Close the door on your way out. The reader logs it either way. #exit_conversation
-> hub.topics
