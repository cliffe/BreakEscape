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

=== start ===
// A reload restarts the story here: once met, go to hub for the right greeting (L3 R2-m2).
{ gwen_met: -> hub }
~ gwen_met = true
Gwen Pryce: Evening, love! Welcome to Members' Night. Coats go through the hatch, when it agrees to open.
Gwen Pryce: Kwame's fridge is full tonight. Help yourself, and put some out where folk are sitting, and you'll soon see who comes.
Gwen Pryce: And I keep everyone's lost property. Folk come for their own things.
Gwen Pryce: If you take something back, leave it well inside their room, not in a doorway, and they'll fetch it themselves.
-> hub.topics

=== hub ===
{ eh_circle_warned:
    Gwen Pryce: Folk are on edge tonight, love. Somebody's been saying things. #delivery: worried, lowered voice
    { not gwen_keys_given:
        Gwen Pryce: And I'm keeping my keys on me tonight, love. Sorry.
    }
- else:
    Gwen Pryce: Hello again, love. Need anything?
}
-> topics

= topics
+ {not gwen_talk_night} [How's the night going?] -> gwen_talk_night
+ {not se_intel_lodge_hargreaves_where} [Did anyone slip out during the lecture?] -> gwen_witness
+ [Has anything been handed in?] -> gwen_lost_property
+ [Where can I get something to eat?] -> gwen_food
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
    Gwen Pryce: Would you, love? Bless you. Here's my keys, and the brass one's the cloak hatch.
- else:
    Gwen Pryce: Kind of you, love, but I've mislaid my keys. Again.
}
-> hub.topics

=== gwen_lost_property ===
// Re-askable: the topic stays on the menu; each item goes once, the five members each have one spare ("Anything more of ...?"), then she says plainly it is all gone, and once everything is out she says so.
{ gwen_lp_quayle and gwen_lp_menon and gwen_lp_oduya and gwen_lp_wrona and gwen_lp_hargreaves and gwen_lp_siobhan and gwen_lp2_quayle and gwen_lp2_menon and gwen_lp2_oduya and gwen_lp2_wrona and gwen_lp2_hargreaves:
    Gwen Pryce: You've had the lot, love, and two of most. Nothing left in the box but fluff.
    -> hub.topics
}
Gwen Pryce: Lost property? Folk leave everything with me. Whose?
-> gwen_lp_menu

=== gwen_lp_menu ===
+ [Never mind.] -> hub.topics
+ {not gwen_lp_quayle} [Anything of Professor Quayle's?] -> gwen_lp_quayle_give
+ {gwen_lp_quayle and not gwen_lp2_quayle} [Anything more of Professor Quayle's?] -> gwen_lp_quayle_more
+ {gwen_lp2_quayle} [Anything more of Professor Quayle's?] -> gwen_lp_quayle_none
+ {not gwen_lp_menon} [Anything of Ravi Menon's?] -> gwen_lp_menon_give
+ {gwen_lp_menon and not gwen_lp2_menon} [Anything more of Ravi Menon's?] -> gwen_lp_menon_more
+ {gwen_lp2_menon} [Anything more of Ravi Menon's?] -> gwen_lp_menon_none
+ {not gwen_lp_oduya} [Anything of Delphine Oduya's?] -> gwen_lp_oduya_give
+ {gwen_lp_oduya and not gwen_lp2_oduya} [Anything more of Delphine Oduya's?] -> gwen_lp_oduya_more
+ {gwen_lp2_oduya} [Anything more of Delphine Oduya's?] -> gwen_lp_oduya_none
+ {not gwen_lp_wrona} [Anything of Tomasz Wrona's?] -> gwen_lp_wrona_give
+ {gwen_lp_wrona and not gwen_lp2_wrona} [Anything more of Tomasz Wrona's?] -> gwen_lp_wrona_more
+ {gwen_lp2_wrona} [Anything more of Tomasz Wrona's?] -> gwen_lp_wrona_none
+ {not gwen_lp_hargreaves} [Anything of Mei Lin Hargreaves's?] -> gwen_lp_hargreaves_give
+ {gwen_lp_hargreaves and not gwen_lp2_hargreaves} [Anything more of Mei Lin Hargreaves's?] -> gwen_lp_hargreaves_more
+ {gwen_lp2_hargreaves} [Anything more of Mei Lin Hargreaves's?] -> gwen_lp_hargreaves_none
+ {not gwen_lp_siobhan} [Anything of Siobhan Doyle's?] -> gwen_lp_siobhan_give

=== gwen_lp_quayle_give ===
~ gwen_lp_quayle = true
#give_item:checklist:lodge_lv_quayle_2
Gwen Pryce: The evening's running order, hers.
-> gwen_lp_menu

=== gwen_lp_menon_give ===
~ gwen_lp_menon = true
#give_item:cable:lodge_lv_menon_2
Gwen Pryce: A spare adaptor, Ravi's.
-> gwen_lp_menu

=== gwen_lp_oduya_give ===
~ gwen_lp_oduya = true
#give_item:checklist:lodge_lv_oduya_2
Gwen Pryce: A label off the display case, Delphine's.
-> gwen_lp_menu

=== gwen_lp_wrona_give ===
~ gwen_lp_wrona = true
#give_item:clipboard:lodge_lv_wrona_2
Gwen Pryce: The harbour notice, Tomasz's.
-> gwen_lp_menu

=== gwen_lp_hargreaves_give ===
~ gwen_lp_hargreaves = true
#give_item:checklist:lodge_lv_hargreaves_2
Gwen Pryce: A bookplate with Mei Lin's name on.
-> gwen_lp_menu

=== gwen_lp_siobhan_give ===
~ gwen_lp_siobhan = true
#give_item:binders:lodge_lv_siobhan_2
Gwen Pryce: Membership forms, Siobhan's.
-> gwen_lp_menu

=== gwen_lp_quayle_more ===
~ gwen_lp2_quayle = true
#give_item:checklist:lodge_lv_quayle_4
Gwen Pryce: The running order again, a second copy. Folk print two.
-> gwen_lp_menu

=== gwen_lp_quayle_none ===
Gwen Pryce: That's the lot of Professor Quayle's, love. Nothing more in the box.
-> gwen_lp_menu

=== gwen_lp_menon_more ===
~ gwen_lp2_menon = true
#give_item:cable:lodge_lv_menon_4
Gwen Pryce: Another adaptor, Ravi's. He's forever leaving them.
-> gwen_lp_menu

=== gwen_lp_menon_none ===
Gwen Pryce: That's the lot of Ravi Menon's, love. Nothing more in the box.
-> gwen_lp_menu

=== gwen_lp_oduya_more ===
~ gwen_lp2_oduya = true
#give_item:checklist:lodge_lv_oduya_4
Gwen Pryce: One more label off the display case, Delphine's. The last, mind.
-> gwen_lp_menu

=== gwen_lp_oduya_none ===
Gwen Pryce: That's the lot of Delphine Oduya's, love. Nothing more in the box.
-> gwen_lp_menu

=== gwen_lp_wrona_more ===
~ gwen_lp2_wrona = true
#give_item:clipboard:lodge_lv_wrona_4
Gwen Pryce: A second notice to mariners, Tomasz's. They post them in twos.
-> gwen_lp_menu

=== gwen_lp_wrona_none ===
Gwen Pryce: That's the lot of Tomasz Wrona's, love. Nothing more in the box.
-> gwen_lp_menu

=== gwen_lp_hargreaves_more ===
~ gwen_lp2_hargreaves = true
#give_item:checklist:lodge_lv_hargreaves_4
Gwen Pryce: Another bookplate, Mei Lin's. There was a sheet of them.
-> gwen_lp_menu

=== gwen_lp_hargreaves_none ===
Gwen Pryce: That's the lot of Mei Lin Hargreaves's, love. Nothing more in the box.
-> gwen_lp_menu

=== gwen_leave ===
Gwen Pryce: Off you go, love. Mind the step by the font. #exit_conversation
-> hub.topics
