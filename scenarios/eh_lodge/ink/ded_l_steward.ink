// Eldritch Hacker lodge, "Members' Night" (EH_LODGE_PLAN rev 8.1, §2.3, §5.1, §6.1, §10.1).
// Gwen Pryce, steward: foyer desk and cloak hatch. A witness (koImmune), never pressed (n14): no
// influence, no press beat. Her one witness topic grants Hargreaves's `where` (gated only on its own
// se_intel global, so DL8 counts it). She points the player at Kwame's fridge (§6.1), keeps lost
// property (one lever item per member and Siobhan, each given once), and hands over her keys on
// "I'll mind the desk" only while the circle has not been warned (eh_circle_warned, the first wrong
// call's cost, §10.1; DL9 reads this gate). The keys and the lost-property items live in her itemsHeld
// (lost property from L5, lodge_lv_<owner>_2); the keys' give sits in a has_key branch. Resting point: hub.topics.
VAR eh_circle_warned = false
VAR se_intel_lodge_hargreaves_where = false
VAR has_key = false
VAR gwen_keys_given = false
VAR gwen_lp_quayle = false
VAR gwen_lp_menon = false
VAR gwen_lp_oduya = false
VAR gwen_lp_wrona = false
VAR gwen_lp_hargreaves = false
VAR gwen_lp_siobhan = false
VAR gwen_lp2_quayle = false
VAR gwen_lp2_menon = false
VAR gwen_lp2_oduya = false
VAR gwen_lp2_wrona = false
VAR gwen_lp2_hargreaves = false
VAR gwen_met = false
VAR gwen_remarked = false
VAR gwen_stirs_noted = false
VAR gwen_cloak_noted = false
VAR gwen_clear_noted = false
VAR gwen_robes_noted = false
VAR doom_threshold_stirs = false // Synced scenario global (c3r1 J1)
VAR doom_threshold_robes = false // Synced scenario global (c3r1 J1)
VAR lodge_got_cane = false
VAR lodge_got_cable = false
VAR lodge_got_umbrella = false
VAR lodge_got_tin = false
VAR lodge_got_notebook = false
VAR deduction_outcome_ded_l_quayle = ""
VAR deduction_outcome_ded_l_menon = ""
VAR deduction_outcome_ded_l_oduya = ""
VAR deduction_outcome_ded_l_wrona = ""
VAR deduction_outcome_ded_l_hargreaves = ""
VAR lodge_favour_warned = false // Synced scenario global: set at the first favour ask anywhere; read here for the cloakroom choice (M1)

=== start ===
// A reload restarts the story here: once met, go to hub for the right greeting (L3 R2-m2).
{ gwen_met: -> hub }
~ gwen_met = true
Gwen Pryce: Evening, love! Welcome to Members' Night. Coats go through the hatch, when it agrees to open.
Gwen Pryce: Kwame's fridge is full tonight, if you're peckish.
Gwen Pryce: And I keep everyone's lost property. Folk come for their own things.
-> hub.topics

=== hub ===
{ eh_circle_warned:
    Gwen Pryce: Folk are on edge tonight, love. Somebody's been saying things. #delivery: worried, lowered voice
    { not gwen_keys_given:
        Gwen Pryce: And I'm keeping my keys on me. Sorry. That hatch lock's older than I am, mind.
    }
- else:
    Gwen Pryce: {&Hello again, love. Need anything?|Back, love? What can I do you for?|Still finding your feet? Ask away.}
}
{ not gwen_cloak_noted and not gwen_keys_given and (lodge_got_cane or lodge_got_cable or lodge_got_umbrella or lodge_got_tin or lodge_got_notebook):
    ~ gwen_cloak_noted = true
    Gwen Pryce: Somebody's been in my cloakroom without my keys, love. That lock fights me every night. I'm almost impressed.
}
{ not gwen_clear_noted and (deduction_outcome_ded_l_quayle == "right_clear" or deduction_outcome_ded_l_menon == "right_clear" or deduction_outcome_ded_l_oduya == "right_clear" or deduction_outcome_ded_l_wrona == "right_clear" or deduction_outcome_ded_l_hargreaves == "right_clear"):
    ~ gwen_clear_noted = true
    Gwen Pryce: Word is somebody vouched for one of ours tonight. That's kind of them, love.
}
{ doom_threshold_robes and not gwen_robes_noted:
    ~ gwen_robes_noted = true
    Gwen Pryce: Somebody's tracked wet footprints up the vestry corridor. Bare feet, love. I'm not mopping that.
}
{ doom_threshold_stirs and not doom_threshold_robes and not gwen_stirs_noted:
    ~ gwen_stirs_noted = true
    Gwen Pryce: The tide bell's gone again, love, and hours early. My nan would've had us all home by now.
}
{ not gwen_remarked and (deduction_outcome_ded_l_quayle == "right_guilty" or deduction_outcome_ded_l_menon == "right_guilty" or deduction_outcome_ded_l_oduya == "right_guilty" or deduction_outcome_ded_l_wrona == "right_guilty" or deduction_outcome_ded_l_hargreaves == "right_guilty"):
    ~ gwen_remarked = true
    Gwen Pryce: They say someone had a quiet word with a member tonight. Never thought I'd see it, love.
}
-> topics

= topics
+ {not gwen_talk_night} [How's the night going?] -> gwen_talk_night
+ {not se_intel_lodge_hargreaves_where} [Did anyone slip out during the lecture?] -> gwen_witness
+ [Has anything been handed in?] -> gwen_lost_property
+ [Where can I get something to eat?] -> gwen_food
+ {lodge_favour_warned and not gwen_keys_given and not eh_circle_warned and not (lodge_got_cane and lodge_got_cable and lodge_got_umbrella and lodge_got_tin and lodge_got_notebook)} [Someone's asked me to fetch something from the cloakroom.] -> gwen_keys
+ {not eh_circle_warned and not gwen_keys_given} [I'll mind the desk if you want a break.] -> gwen_keys
+ [I'll let you get on.] -> gwen_leave

=== gwen_talk_night ===
Gwen Pryce: Busy! Forty members, one speaker, and a cloak hatch that sticks if you look at it wrong.
Gwen Pryce: And the tide bell went at thirteen minutes past nine, right on time. My nan said it rang for Old Father Dagon. Gives me the shivers. #delivery: cheerful, a little spooked
-> hub.topics

=== gwen_witness ===
Gwen Pryce: Past my desk? Only young Mei Lin. Asked me for the loo just after ten past nine.
Gwen Pryce: Came back up the vestry corridor right after the tide bell, white as a sheet. #grant_fact:lodge_hargreaves_where
~ se_intel_lodge_hargreaves_where = true
Gwen Pryce: I gave her a biscuit. Students never eat properly.
-> hub.topics

=== gwen_food ===
Gwen Pryce: Kwame's fridge, behind the bar. Cake or pizza, and there's no end to it tonight.
Gwen Pryce: Put it out near where folk are sitting. Anyone peckish will come for some.
-> hub.topics

=== gwen_keys ===
~ gwen_keys_given = true
{ has_key:
    #give_item:key:lodge_gwen_keys
    Gwen Pryce: Would you, love? Bless you. Here's my keys, and the brass one's the cloak hatch. Saves me a trip.
- else:
    Gwen Pryce: Kind of you, love, but I've mislaid my keys. Again.
}
-> hub.topics

=== gwen_lost_property ===
// Re-askable: the topic stays on the menu; each item goes once, the five members each have one spare (the choice reads "Anything more of ...?"), then she says plainly it is all gone, and once everything is out she says so.
{ gwen_lp_quayle and gwen_lp_menon and gwen_lp_oduya and gwen_lp_wrona and gwen_lp_hargreaves and gwen_lp_siobhan and gwen_lp2_quayle and gwen_lp2_menon and gwen_lp2_oduya and gwen_lp2_wrona and gwen_lp2_hargreaves:
    Gwen Pryce: You've had the lot, love, and two of most. Nothing left in the box but fluff.
    -> hub.topics
}
Gwen Pryce: Lost property? Folk leave everything with me. Whose?
-> gwen_lp_menu

=== gwen_lp_menu ===
// One choice per owner (dialog R1 E1): the knot behind it gives the first item, then the second, then says that's the lot.
+ [Never mind.] -> hub.topics
+ [Anything {gwen_lp_quayle:more }of Professor Quayle's?] -> gwen_lp_ask_quayle
+ [Anything {gwen_lp_menon:more }of Ravi Menon's?] -> gwen_lp_ask_menon
+ [Anything {gwen_lp_oduya:more }of Delphine Oduya's?] -> gwen_lp_ask_oduya
+ [Anything {gwen_lp_wrona:more }of Tomasz Wrona's?] -> gwen_lp_ask_wrona
+ [Anything {gwen_lp_hargreaves:more }of Mei Lin Hargreaves's?] -> gwen_lp_ask_hargreaves
+ {not gwen_lp_siobhan} [Anything of Siobhan Doyle's?] -> gwen_lp_ask_siobhan

=== gwen_lp_ask_quayle ===
{
- not gwen_lp_quayle:
    ~ gwen_lp_quayle = true
    #give_item:checklist:lodge_lv_quayle_2
    Gwen Pryce: The evening's running order, hers.
    Gwen Pryce: Take it through to her in the library, would you? She'll want it.
- not gwen_lp2_quayle:
    ~ gwen_lp2_quayle = true
    #give_item:checklist:lodge_lv_quayle_4
    Gwen Pryce: The running order again, a second copy. Folk print two.
- else:
    Gwen Pryce: That's the lot of Professor Quayle's, love. Nothing more in the box.
}
-> gwen_lp_menu

=== gwen_lp_ask_menon ===
{
- not gwen_lp_menon:
    ~ gwen_lp_menon = true
    #give_item:cable:lodge_lv_menon_2
    Gwen Pryce: A spare adaptor, Ravi's.
    Gwen Pryce: Run it back to him in the hall, would you? He'll want it.
- not gwen_lp2_menon:
    ~ gwen_lp2_menon = true
    #give_item:cable:lodge_lv_menon_4
    Gwen Pryce: Another adaptor, Ravi's. He's forever leaving them.
- else:
    Gwen Pryce: That's the lot of Ravi's, love. Nothing more in the box.
}
-> gwen_lp_menu

=== gwen_lp_ask_oduya ===
{
- not gwen_lp_oduya:
    ~ gwen_lp_oduya = true
    #give_item:checklist:lodge_lv_oduya_2
    Gwen Pryce: A label off the display case, Delphine's.
    Gwen Pryce: Take it through to her in the bar, would you? She'll want it.
- not gwen_lp2_oduya:
    ~ gwen_lp2_oduya = true
    #give_item:checklist:lodge_lv_oduya_4
    Gwen Pryce: One more label off the display case, Delphine's. The last, mind.
- else:
    Gwen Pryce: That's the lot of Delphine's, love. Nothing more in the box.
}
-> gwen_lp_menu

=== gwen_lp_ask_wrona ===
{
- not gwen_lp_wrona:
    ~ gwen_lp_wrona = true
    #give_item:clipboard:lodge_lv_wrona_2
    Gwen Pryce: The harbour notice, Tomasz's.
    Gwen Pryce: Take it through to him in the bar, would you? He'll want it.
- not gwen_lp2_wrona:
    ~ gwen_lp2_wrona = true
    #give_item:clipboard:lodge_lv_wrona_4
    Gwen Pryce: A second notice to mariners, Tomasz's. They post them in twos.
- else:
    Gwen Pryce: That's the lot of Tomasz's, love. Nothing more in the box.
}
-> gwen_lp_menu

=== gwen_lp_ask_hargreaves ===
{
- not gwen_lp_hargreaves:
    ~ gwen_lp_hargreaves = true
    #give_item:checklist:lodge_lv_hargreaves_2
    Gwen Pryce: A bookplate with Mei Lin's name on.
    Gwen Pryce: Take it through to her in the library, would you? She'll want it.
- not gwen_lp2_hargreaves:
    ~ gwen_lp2_hargreaves = true
    #give_item:checklist:lodge_lv_hargreaves_4
    Gwen Pryce: Another bookplate, Mei Lin's. There was a sheet of them.
- else:
    Gwen Pryce: That's the lot of Mei Lin's, love. Nothing more in the box.
}
-> gwen_lp_menu

=== gwen_lp_ask_siobhan ===
~ gwen_lp_siobhan = true
#give_item:binders:lodge_lv_siobhan_2
Gwen Pryce: Membership forms, Siobhan's.
Gwen Pryce: Leave it out by her office, would you? She'll want it.
-> gwen_lp_menu

=== gwen_leave ===
Gwen Pryce: Off you go, love. Don't let the hatch bite you. #exit_conversation
-> hub.topics
