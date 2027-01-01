// eh02 Low Season: Zadok Allen, an old local, in the hotel kitchen. He tells the town's story in three turns,
// each asked once and in order, then says he is going home; he never mentions a guest.
// The scenario hides him once pq_last_bell is set (eventMappings, setVisible false).
// Each lore_z_* global is set at the end of its turn, so a reload part-way through never loses the rest.

// Synced scenario globals: his book on the stool (Colin's favour) sets the same three when read.
VAR lore_z_1 = false
VAR lore_z_2 = false // Synced scenario global
VAR lore_z_3 = false // Synced scenario global
VAR lore_z_lead = false
VAR lore_z_stop = false
VAR zadok_met = false
// His "whole story" line, said once on the first talk after the story is told
VAR zadok_whole_said = false
// Goodbye said once: 0 nothing; 1 wordless goodbye just said; 2 next visit opens with a return line
VAR back = 0
// The storm (scenario globals): once the rain is on (35) and before the squall (55), his warning on the next talk, once.
// At 55 he goes home when the chat closes (scenario eventMappings). The housekeeper reads v_zadok_rain_said.
VAR doom_threshold_rain = false
VAR doom_threshold_squall = false
VAR v_zadok_rain_said = false
VAR pq_last_bell = false
// Colin's favour (scenario globals): after a yes, the player can send Zadok home. Done, he goes when the chat
// closes (scenario eventMappings) and leaves his book on the stool.
VAR v_sq_colin_yes = false
VAR v_sq_colin_done = false
// An innocent Colin fetched him back: he's stopping, so no second goodbye.
VAR v_sq_colin_fixed = false // Synced scenario global
VAR zadok_back_said = false

=== start ===
{not zadok_met and not lore_z_stop:
    Zadok Allen: Zadok Allen. Sit yourself down. And don't drink the bottled water.
    ~ zadok_met = true
}
-> hub

// A talk closed by Goodbye reopens here, at the top of hub (the chat re-runs the knot its choices rest in),
// so Z6 and a stop cut short by a reload are checked here. Within one talk the turns return to the choices.
=== hub ===
{lore_z_3 and not lore_z_stop and not v_sq_colin_fixed: -> z_stop}
// Return line after a goodbye. Once he has told the whole story, the next talk opens with his "whole story" line,
// said once (after a goodbye or not); talks after that open with no line.
{
- v_sq_colin_fixed and not zadok_back_said:
    ~ zadok_back_said = true
    ~ back = 0
    Zadok Allen: Colin came after me. I'm stopping in tonight.
- lore_z_stop:
    ~ back = 0
    {not zadok_whole_said:
        ~ zadok_whole_said = true
        Zadok Allen: You've had the whole story. Get some sleep, if you can.
    }
- back == 2:
    ~ back = 0
    Zadok Allen: {&Back, are you?|Sit down, then.|Pull up a stool.}
- back == 1:
    ~ back = 2
}
{doom_threshold_rain and not doom_threshold_squall and not v_zadok_rain_said and not v_sq_colin_fixed:
    ~ v_zadok_rain_said = true
    Zadok Allen: If this gets any worse I'm off home.
}
-> choices

= choices
// The three turns stay sticky (+): each one's flag is set at its end, so a reload part-way through offers it again.
+ {not lore_z_stop and not lore_z_1} [Lived here long? #kind:ask]
    -> z_long
+ {not lore_z_stop and lore_z_1 and not lore_z_2} [What did the town pay? #kind:ask]
    -> z_paid
+ {not lore_z_stop and lore_z_2 and not lore_z_3} [Who keeps it going now? #kind:ask]
    -> z_now
* {not lore_z_stop and not lore_z_lead} [Anything I should know about tonight? #kind:ask]
    -> z_tonight
+ {v_sq_colin_yes and not v_sq_colin_done and not doom_threshold_squall and not pq_last_bell} [Colin says he'll watch the slipway. Go home. #kind:say]
    -> z_go_home
+ [Goodbye. #kind:leave]
    ~ back = 2
    #exit_conversation
    Zadok Allen: Mind how you go.
    -> hub

=== z_long ===
Zadok Allen: All my life. When my grandad was young the fish ran out, and the boats came back empty for years.
Zadok Allen: A captain called Marsh rowed out to the reef and came back with a deal.
Zadok Allen: After that the nets came up full, with gold in them. Strange gold. Nobody in this town ever made it.
~ lore_z_1 = true
-> hub.choices

=== z_paid ===
Zadok Allen: People. Strangers came first, the ones nobody would miss.
Zadok Allen: When that wasn't enough, the families who'd signed gave up their own children. They were raised on water from the reef and sent down to it once they were grown.
Zadok Allen: Everyone knew. Everyone ate the fish.
~ lore_z_2 = true
-> hub.choices

=== z_now ===
Zadok Allen: The Esoteric Order of Sunken Stars. That's the families that signed, and anyone who's joined them since.
Zadok Allen: There aren't enough locals left to pay. So they bring strangers in and give them the water.
Zadok Allen: At the Homecoming they sing them down to the reef, to Father Dagon and the Mother.
~ lore_z_3 = true
{v_sq_colin_fixed: -> hub.choices}
-> z_stop

=== z_tonight ===
Zadok Allen: Stay away from the harbour, and bolt your door if it has a bolt.
~ lore_z_lead = true
-> hub.choices

// Colin's favour: the player's own thought of the cost, then send him or not. Sent, he leaves his book and goes
// when the chat closes. The done flag is set first, so a cut chat still counts it.
=== z_go_home ===
Send Zadok home along the front in this storm? Nobody else watches the slipway. #speaker:player
+ [Send him home #kind:say]
    ~ v_sq_colin_done = true
    Zadok Allen: Colin said that? Then I'll go while the rain lets me.
    Zadok Allen: I've left my book on the stool. Read it if you're stopping up.
    Narrator: Zadok takes his coat off the hook and goes out the back door into the rain. #exit_conversation
    -> END
+ [Not yet #kind:say]
    -> hub.choices

=== z_stop ===
~ back = 0
Zadok Allen: I've seen what comes up off the end of that pier.
Zadok Allen: I'm going home before the last bell, and I'm locking my door. I don't open it on Homecoming night.
~ lore_z_stop = true
-> hub.choices
