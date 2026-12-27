// eh02 Low Season: Samira Haddad, tour leader. Lounge, by the window; room 15.
// Her lines are the same whoever is dealt, except where a dealt or server global says otherwise.
// Rumours (fixed subjects, dealt text): Rhys's errand (hs_rhys_p), Grace's room (hs_grace_r).

// Quest and fight state, written by the server and deduction-runtime.js
VAR pq_v_samira_taken = false
VAR pq_v_samira_ready = false
VAR pq_v_samira_early = false
VAR pq_v_samira_handed = false
VAR pq_v_samira_revealed = false
VAR pq_v_samira_seen = false
VAR pq_v_samira_beaten = false
VAR pq_v_samira_wronged = false
VAR pq_v_samira_lost = false
VAR pq_v_samira_refused = ""

// Hearsay stances: set by GET /ink once she is met, from each card's saysGlobal (never a scenario global)
VAR hearsay_dealt = false
VAR v_hs_mark_rhys_p = false
VAR v_hs_mark_grace_r = false
VAR se_intel_hs_rhys_p = false
VAR se_intel_hs_grace_r = false

// Her own story state
VAR samira_met = false
VAR samira_job_heard = false
VAR samira_night_heard = false
VAR samira_speech_done = false
VAR samira_caught_done = false
VAR samira_found_done = false
VAR samira_lost_seen = false
// Set while the hand-over warning is on screen, so a reopen shows it again
VAR samira_confirm_open = false
// Goodbye said once: 0 nothing; 1 wordless goodbye just said; 2 next visit opens with a return line
VAR back = 0
// Kits: the technician's keylogger on the guest PC's keyboard lead; she signs in once when asked to check her mail
VAR v_samira_mail_bugged = false
VAR v_samira_mail_captured = false

// The other four, for her one line after anyone is knocked out (v_samira_saw_ko) and to drop rumours about anyone down
VAR v_samira_saw_ko = false
VAR pq_v_rhys_beaten = false
VAR pq_v_rhys_wronged = false
VAR pq_v_grace_beaten = false
VAR pq_v_grace_wronged = false
VAR pq_v_colin_beaten = false
VAR pq_v_colin_wronged = false
VAR pq_v_lorna_beaten = false
VAR pq_v_lorna_wronged = false

=== function others_down() ===
~ return pq_v_rhys_beaten or pq_v_rhys_wronged or pq_v_grace_beaten or pq_v_grace_wronged or pq_v_colin_beaten or pq_v_colin_wronged or pq_v_lorna_beaten or pq_v_lorna_wronged

=== function rumour_rhys_open() ===
~ return hearsay_dealt and not se_intel_hs_rhys_p and not pq_v_rhys_beaten and not pq_v_rhys_wronged

=== function rumour_grace_open() ===
~ return hearsay_dealt and not se_intel_hs_grace_r and not pq_v_grace_beaten and not pq_v_grace_wronged

=== start ===
{pq_v_samira_beaten or pq_v_samira_wronged: -> after_fight}
{pq_v_samira_revealed: -> found_out}
{pq_v_samira_lost and not samira_lost_seen: -> hub}
{not samira_met: -> first_meeting}
// After a goodbye the hub prints the return line instead (a reload after a goodbye starts here).
{back == 0:
    {pq_v_samira_handed:
        Samira Haddad: Hello again. Everyone's where they should be, thanks to you.
    - else:
        {pq_v_samira_taken and not pq_v_samira_lost:
            Samira Haddad: Any luck with that room list?
        - else:
            Samira Haddad: Still no manager. Still no list.
        }
    }
}
-> hub

=== first_meeting ===
~ samira_met = true
Samira Haddad: You're not staff, are you? No. Shame.
Samira Haddad: I've fifteen people on my tour, all upstairs somewhere, and nobody can tell me which rooms they're in. #delivery: tired, half laughing at herself
-> hub

// A chat closed by exit reopens here, not at start, so a fight or a reveal since the last talk is checked here too.
=== hub ===
{pq_v_samira_beaten or pq_v_samira_wronged: -> after_fight}
{pq_v_samira_revealed: -> found_out}
{pq_v_samira_lost and not samira_lost_seen: -> after_lost}
{not v_samira_saw_ko and others_down() and not pq_v_samira_beaten and not pq_v_samira_wronged and not pq_v_samira_revealed: -> saw_ko}
// Return line after a goodbye. Plain once she has beaten the player.
{
- back == 2:
    ~ back = 0
    {pq_v_samira_lost:
        Samira Haddad: That's close enough. What do you want?
    - else:
        {pq_v_samira_taken and not pq_v_samira_handed:
            Samira Haddad: Found my room list yet?
        - else:
            Samira Haddad: {&Hello again.|Any news?|What can I do for you?}
        }
    }
- back == 1:
    ~ back = 2
}
-> topics

// The errand first (a found list, and the mail check once the keylogger is on, go at the top), then her topics,
// the two rumours behind one choice, the exit.
= topics
+ {not pq_v_samira_lost and pq_v_samira_early and not pq_v_samira_ready and not pq_v_samira_handed} [I've got your room list. #kind:show]
    -> quest_early
+ {not pq_v_samira_lost and pq_v_samira_ready and not pq_v_samira_handed} [I've got the list of your party's rooms. #kind:show]
    -> quest_confirm
* {v_samira_mail_bugged and not v_samira_mail_captured and not pq_v_samira_lost} [Could the hotel have emailed you the room list? #kind:trick]
    -> check_mail
+ {not pq_v_samira_lost and not pq_v_samira_taken and not pq_v_samira_handed and not pq_v_samira_early and not pq_v_samira_ready} [I could find out the room numbers for you. #kind:help]
    -> quest_offer
+ {not pq_v_samira_lost and pq_v_samira_taken and not pq_v_samira_handed and not pq_v_samira_ready and not pq_v_samira_early} [What was it you needed again? #kind:help]
    -> quest_reminder
* {not samira_job_heard} [You run a tour? Here, this time of year? #kind:ask]
    -> job
* {not samira_night_heard} [Did you get any sleep last night? #kind:ask]
    -> last_night
+ {rumour_rhys_open() or rumour_grace_open()} [Ask about the other guests. #kind:ask]
    -> guests
+ [I'll leave you to it. #kind:leave]
    ~ back = 2
    #exit_conversation
    Samira Haddad: Night.
    -> hub

// The two rumours, one short sub-menu with a way back. A stitch of hub, so a reopen goes through the hub's checks.
= guests
* {rumour_rhys_open()} [What do you make of Rhys, the photographer? #kind:ask]
    -> rumour_rhys
* {rumour_grace_open()} [Have you spoken to Grace at all? #kind:ask]
    -> rumour_grace
+ [Never mind. #kind:say]
    -> topics

// Her one line after the player accused her and lost the fight. The same whether she is one of them or not.
=== after_lost ===
~ back = 0
~ samira_met = true
~ samira_lost_seen = true
Samira Haddad: You started that, and you lost. Keep your distance.
{pq_v_samira_taken and not pq_v_samira_handed:
    Samira Haddad: And forget the room list. I'll ask Lorna again.
}
-> hub

=== job ===
~ samira_job_heard = true
Samira Haddad: Coach tours. Mostly retired folk who like a sea view and a set lunch.
Samira Haddad: The hotel was half price out of season, and they don't mind the weather. They mind the stairs. #delivery: dry
-> hub

// Kits: she signs in on the lounge guest PC, so the keylogger on its lead catches what she types.
=== check_mail ===
~ v_samira_mail_captured = true
Samira Haddad: Worth a look. Give me a minute.
Samira Haddad: No room list. I'll try again in the morning.
-> hub

=== last_night ===
~ samira_night_heard = true
Samira Haddad: Some. Dinner with the group, then cards in here until they started nodding off in their chairs.
Samira Haddad: I saw them all up the stairs and went to bed. That's my evening, every evening.
-> hub

=== quest_offer ===
Samira Haddad: Would you? Lorna said she'd print me a list off the booking system when she had a minute. That was before dinner.
Samira Haddad: The computer's in the back office. If you can get hold of that list, I'd be very grateful. #set_global:pq_v_samira_taken:true
// Set here too: the tag applies after the next choices are built, so the offer would be listed twice.
~ pq_v_samira_taken = true
-> hub

=== quest_reminder ===
Samira Haddad: The list of which rooms my party are in. It comes off the booking system in the back office.
-> hub

=== quest_early ===
~ back = 2
#exit_conversation
Narrator: You decide to hold on to it until you've looked at Samira's mail and her room.
-> hub

=== quest_confirm ===
{ samira_confirm_open:
    Narrator: You still have it. Once you hand it over, you can't take it back. If she's one of them, you'll have helped them.
- else:
    ~ samira_confirm_open = true
    Narrator: Once you hand it over, you can't take it back. If she's one of them, you'll have helped them.
}
+ [Actually, I'll hang on to it for now. #kind:say]
    ~ samira_confirm_open = false
    Samira Haddad: All right. I'll keep counting heads the slow way.
    -> hub
+ [Here you are. #kind:show]
    ~ samira_confirm_open = false
    -> quest_give

=== quest_give ===
Samira Haddad: Let's have a look. #quest:v_samira
{pq_v_samira_refused != "": -> quest_refused}
{pq_v_samira_revealed: -> quest_revealed}
-> quest_thanks

=== quest_refused ===
Samira Haddad: Hang on to it a minute. I can't think straight just now.
-> hub

=== quest_thanks ===
Samira Haddad: Oh, thank goodness. I had the sheet with their rooms on it this morning. I left it on the coach.
Samira Haddad: I couldn't ring the office and tell them I'd lost fifteen pensioners in a hotel. I'd never have heard the end of it. #delivery: relieved, a little embarrassed
-> hub

=== quest_revealed ===
{not samira_speech_done:
    ~ samira_speech_done = true
    -> quest_speech ->
}
-> found_out_lines

=== found_out ===
{pq_v_samira_seen or samira_found_done:
    Samira Haddad: I've nothing more to say to you. #exit_conversation
    -> END
}
-> found_out_lines

=== found_out_lines ===
~ samira_found_done = true
Samira Haddad: At two o'clock I knock on every door, and they follow me down to the water.
Samira Haddad: The Mother wanted a full coach this year. I'm not bringing her fourteen.#delivery: calm, pleasant #exit_conversation
-> END

// Opened by her own npc_ko mapping, 5 s after she goes down (once the server has settled the fight).
// A fight that settles later than that finds neither global set: one plain line that says nothing of guilt, and the chat closes.
=== ko_scene ===
~ back = 0
{pq_v_samira_beaten or pq_v_samira_wronged: -> after_fight}
Narrator: Samira is out cold. #exit_conversation
-> END

=== after_fight ===
{pq_v_samira_beaten:
    {not samira_caught_done:
        ~ samira_caught_done = true
        -> caught_speech ->
    }
    Samira Haddad: Go on, lock me in a cupboard. The Mother can call them down without me. #delivery: winded, smiling #exit_conversation
    -> END
}
Samira Haddad: What was that for? I'm a tour guide. I hand out lunch vouchers. #delivery: shaken, angry
Samira Haddad: Stay away from me and my party. #exit_conversation
-> END

=== rumour_rhys ===
~ se_intel_hs_rhys_p = true
Samira Haddad: Not well. I did notice one thing.
{v_hs_mark_rhys_p:
    Samira Haddad: I saw Rhys photographing the fire exits and the guest register on the desk. Not once the ballroom. #grant_fact:hs_rhys_p
- else:
    Samira Haddad: Rhys spent the afternoon photographing the ballroom. He kept on about the light. #grant_fact:hs_rhys_p
}
-> hub

=== rumour_grace ===
~ se_intel_hs_grace_r = true
Samira Haddad: Only to say hello. She's two doors down from me.
{v_hs_mark_grace_r:
    Samira Haddad: I passed Grace's open door. A page of jar labels on her desk, with high water ringed on it. #grant_fact:hs_grace_r
- else:
    Samira Haddad: I passed Grace's open door. Sample bags on the desk, that's all. #grant_fact:hs_grace_r
}
-> hub

// Her one line after another guest is knocked out. Names nobody; true whether she is one of them or not.
=== saw_ko ===
~ back = 0
Samira Haddad: I heard someone went down hard tonight. Ask me what you like, but from over there.
~ v_samira_saw_ko = true
-> hub

// ROUGH_EH02 11.5: her speech once she is put down as a cultist (lore plan 6.1).
=== caught_speech ===
Samira Haddad: Fine. I brought a whole coachload here, and nobody at home will come looking for them.
Samira Haddad: They've drunk the water at every meal since Tuesday.
->->

// Owner, 27 Dec: her speech after a hand-in that reveals her, about what the player just helped with (lore plan 6.1).
=== quest_speech ===
Samira Haddad: Thank you. That's my rooming list. Fifteen guests, and the door each one is sleeping behind.
->->
