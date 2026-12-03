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
VAR gwen_met = false

=== start ===
// A reload restarts the story here: once met, go to hub for the right greeting (L3 R2-m2).
{ gwen_met: -> hub }
~ gwen_met = true
Gwen Pryce: Evening, love! Welcome to Members' Night. Coats go through the hatch, when it agrees to open.
Gwen Pryce: Kwame's fridge is full tonight. Help yourself, and put some out where folk are sitting; you'll soon see who comes.
-> hub.topics

=== hub ===
{ eh_circle_warned:
    Gwen Pryce: Folk are on edge tonight, love. Somebody's been saying things. #delivery: worried, lowered voice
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
Gwen Pryce: And the tide bell went at thirteen minutes past nine, right on time. Gives me the shivers every turn of the tide. #delivery: cheerful, a little spooked
-> hub.topics

=== gwen_witness ===
Gwen Pryce: Past my desk? Only young Mei Lin. Asked me for the loo just after ten past nine.
Gwen Pryce: Came back up the vestry corridor right after the tide bell, white as a sheet. #grant_fact:lodge_hargreaves_where
~ se_intel_lodge_hargreaves_where = true
Gwen Pryce: I gave her a biscuit. Students never eat properly.
-> hub.topics

=== gwen_food ===
Gwen Pryce: Kwame's fridge, behind the bar. Cake or pizza, and there's no end to it tonight.
Gwen Pryce: Put it down well inside a room, near where folk are sitting. Anyone peckish will come for some.
-> hub.topics

=== gwen_keys ===
~ gwen_keys_given = true
{ has_key:
    #give_item:key:lodge_gwen_keys
    Gwen Pryce: Would you, love? Bless you. Here's my keys; the brass one's the cloak hatch.
- else:
    Gwen Pryce: Kind of you, love, but I've mislaid my keys. Again.
}
-> hub.topics

=== gwen_lost_property ===
// Re-askable: the topic stays on the menu; each item goes once, and once all six are out she says so.
{ gwen_lp_quayle and gwen_lp_menon and gwen_lp_oduya and gwen_lp_wrona and gwen_lp_hargreaves and gwen_lp_siobhan:
    Gwen Pryce: You've had the lot, love. Nothing left in the box but fluff.
    -> hub.topics
}
Gwen Pryce: Lost property? Folk leave everything with me. Whose things are you after?
-> gwen_lp_menu

=== gwen_lp_menu ===
+ [Never mind.] -> hub.topics
+ {not gwen_lp_quayle} [Anything of Professor Quayle's?] -> gwen_lp_quayle_give
+ {not gwen_lp_menon} [Anything of Ravi Menon's?] -> gwen_lp_menon_give
+ {not gwen_lp_oduya} [Anything of Delphine Oduya's?] -> gwen_lp_oduya_give
+ {not gwen_lp_wrona} [Anything of Tomasz Wrona's?] -> gwen_lp_wrona_give
+ {not gwen_lp_hargreaves} [Anything of Mei Lin Hargreaves's?] -> gwen_lp_hargreaves_give
+ {not gwen_lp_siobhan} [Anything of Siobhan Doyle's?] -> gwen_lp_siobhan_give

=== gwen_lp_quayle_give ===
~ gwen_lp_quayle = true
#give_item:checklist:lodge_lv_quayle_2
Gwen Pryce: The evening's running order, hers. Leave it well inside her room where she'll see it, not in a doorway.
-> gwen_lp_menu

=== gwen_lp_menon_give ===
~ gwen_lp_menon = true
#give_item:cable:lodge_lv_menon_2
Gwen Pryce: A spare adaptor of Ravi's. Leave it well inside his room where he'll see it, not in a doorway.
-> gwen_lp_menu

=== gwen_lp_oduya_give ===
~ gwen_lp_oduya = true
#give_item:checklist:lodge_lv_oduya_2
Gwen Pryce: A label off the display case, Delphine's. Leave it well inside her room where she'll see it, not in a doorway.
-> gwen_lp_menu

=== gwen_lp_wrona_give ===
~ gwen_lp_wrona = true
#give_item:clipboard:lodge_lv_wrona_2
Gwen Pryce: The harbour notice for Tomasz. Leave it well inside his room where he'll see it, not in a doorway.
-> gwen_lp_menu

=== gwen_lp_hargreaves_give ===
~ gwen_lp_hargreaves = true
#give_item:checklist:lodge_lv_hargreaves_2
Gwen Pryce: A bookplate with Mei Lin's name on. Leave it well inside her room where she'll see it, not in a doorway.
-> gwen_lp_menu

=== gwen_lp_siobhan_give ===
~ gwen_lp_siobhan = true
#give_item:binders:lodge_lv_siobhan_2
Gwen Pryce: Membership forms, Siobhan's. Leave them well inside her room where she'll see them, not in a doorway.
-> gwen_lp_menu

=== gwen_leave ===
Gwen Pryce: Off you go, love. Mind the third stair. #exit_conversation
-> hub.topics
