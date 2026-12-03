// Eldritch Hacker lodge, "Members' Night" (EH_LODGE_PLAN rev 8.1, §2.3, §5.1, §6.2, §9 T1, §10.1).
// Kwame Mensah, barman. A witness (koImmune) and the one pressable witness. Two witness topics, both free
// and both gated only on their own se_intel global (DL8 counts them): Quayle's tattoo and Wrona on the
// terrace. A wary Kwame still answers them (a fumbled approach never shuts a route, M5). The dusting tip
// names three glasses alike and grants nothing (§6.2, condition 7). Lost property: one lever item per
// member and Siobhan, given once each (L5's itemsHeld, lodge_lv_<owner>_3).
// The press beat (L2_R1 M2; d16, truth only): the hub choice only asks; Kwame says what pressing costs,
// then "Not yet" first. Each push costs 20 influence (se_influence) and gets a true, vague line about the
// room, never a grant. Bands (social.characters, scenario data): wary at -20, refuses at -40, reports at
// -60 (the third push), whose trigger runs the T1 tamper (and, from L6, doom_add word_out). Before that
// push he warns plainly (influence <= -40); after it his greeting owns the report. The kind word
// gives +20 once (the recovery). Resting point: hub.topics.
EXTERNAL se_influence(delta, reason)
VAR ded_l_barman_influence = 0
VAR ded_l_barman_questions = 0
VAR ded_l_barman_wary = false
VAR ded_l_barman_reported = false
VAR ded_l_barman_kind_given = false
VAR se_intel_lodge_quayle_have_1 = false // Synced scenario global
VAR se_intel_lodge_wrona_where = false
VAR kwame_lp_quayle = false
VAR kwame_lp_menon = false
VAR kwame_lp_oduya = false
VAR kwame_lp_wrona = false
VAR kwame_lp_hargreaves = false
VAR kwame_lp_siobhan = false
VAR kwame_met = false

=== function se_influence(delta, reason) ===
// Fallback only: the real binding does the work.
~ return 0

=== start ===
// A reload restarts the story here: once met, go to hub for the right greeting (L3 R2-m2).
{ kwame_met: -> hub }
~ kwame_met = true
Kwame Mensah: Evening. Tea, coffee, or the Society's own rum? I'd take the tea. The rum has opinions.
-> hub.topics

=== hub ===
{
- ded_l_barman_reported:
    Kwame Mensah: I told them. You pushed. #delivery: flat, not sorry
- ded_l_barman_wary:
    Kwame Mensah: Still here? I've glasses to polish, and they don't ask questions. #delivery: flat, cooler than before
- else:
    Kwame Mensah: {&Back again. What can I get you?|Another tea? The pot's still warm.|You again. The rum's still not for you.}
}
-> topics

= topics
+ {not kwame_talk_bar} [Busy night?] -> kwame_talk_bar
+ {not se_intel_lodge_quayle_have_1} [Seen any tattoos tonight?] -> kwame_tattoo
+ {not se_intel_lodge_wrona_where} [Who stepped out when the tide bell went?] -> kwame_terrace
+ [Anything here worth a closer look?] -> kwame_glasses
+ [Has anything been handed in?] -> kwame_lost_property
+ {not ded_l_barman_kind_given} [Thanks for keeping everyone's glass full.] -> kwame_kind
+ [Come on, Kwame. Who's been acting strangely?] -> kwame_press_ask
+ [I'll leave you to it.] -> kwame_leave

=== kwame_talk_bar ===
Kwame Mensah: Busy enough. Members drink like the sea's coming for them. Which, the way tonight's speaker talks, it might be.
Kwame Mensah: The fridge is full, too. Gwen's orders. Cake or pizza, help yourself.
-> hub.topics

=== kwame_tattoo ===
Kwame Mensah: Tomasz's arms you can see for yourself. The professor's is the surprise: a little blue wave, on her wrist. #grant_fact:lodge_quayle_have_1
~ se_intel_lodge_quayle_have_1 = true
Kwame Mensah: Saw it when she rinsed her sherry glass at my sink. Didn't say a word. Neither did she.
-> hub.topics

=== kwame_terrace ===
Kwame Mensah: Tomasz was out on the terrace with his pipe when the bell rang, just after ten past. #grant_fact:lodge_wrona_where
~ se_intel_lodge_wrona_where = true
Kwame Mensah: I could see his smoke from here. He came back in smelling like a bonfire, same as always.
-> hub.topics

=== kwame_glasses ===
Kwame Mensah: Glasses. Nobody's cleared the sherry glass, Ravi's cup or Siobhan's mug all night.
Kwame Mensah: Whatever's on them is from tonight. I polish the lot at closing, not before.
-> hub.topics

=== kwame_kind ===
~ ded_l_barman_kind_given = true
~ se_influence(20, "kind_word")
Kwame Mensah: Kind of you. Nobody thanks the barman. Have this one on the house; it's only tea.
-> hub.topics

=== kwame_press_ask ===
{
- ded_l_barman_reported:
    Kwame Mensah: You've had your answer. The committee knows who's asking now.
- ded_l_barman_influence <= -40:
    Kwame Mensah: One more and I tell the committee who's asking questions. Then everyone knows, and things go missing. #delivery: low, deadly serious
- ded_l_barman_wary:
    Kwame Mensah: You're asking again. Keep on, and people will start asking about you. #delivery: low, warning
- else:
    Kwame Mensah: I pour drinks. I don't tell tales. Lean on me and I'll stop being friendly.
}
+ [Not yet. Forget I asked.] -> kwame_press_off
+ [Someone here isn't what they seem. Help me.] -> kwame_press

=== kwame_press_off ===
Kwame Mensah: Forgotten already.
-> hub.topics

=== kwame_press ===
~ ded_l_barman_questions += 1
~ se_influence(-20, "pressed")
{ stopping:
- Kwame Mensah: Everyone here is a bit odd. That's why they joined. The sea gets into people.
- Kwame Mensah: The members whisper about the undercroft. I don't go down there. Nobody asks me to.
- Kwame Mensah: Enough. I've told you what I saw, and that's all I saw. #delivery: firm, done with it
}
-> hub.topics

=== kwame_lost_property ===
// Re-askable: the topic stays on the menu; each item goes once, and once all six are out he says so.
{ kwame_lp_quayle and kwame_lp_menon and kwame_lp_oduya and kwame_lp_wrona and kwame_lp_hargreaves and kwame_lp_siobhan:
    Kwame Mensah: That's everything from under the bar. You've cleaned me out.
    -> hub.topics
}
Kwame Mensah: Lost property lives under the bar. Whose things?
-> kwame_lp_menu

=== kwame_lp_menu ===
+ [Never mind.] -> hub.topics
+ {not kwame_lp_quayle} [Anything of Professor Quayle's?] -> kwame_lp_quayle_give
+ {not kwame_lp_menon} [Anything of Ravi Menon's?] -> kwame_lp_menon_give
+ {not kwame_lp_oduya} [Anything of Delphine Oduya's?] -> kwame_lp_oduya_give
+ {not kwame_lp_wrona} [Anything of Tomasz Wrona's?] -> kwame_lp_wrona_give
+ {not kwame_lp_hargreaves} [Anything of Mei Lin Hargreaves's?] -> kwame_lp_hargreaves_give
+ {not kwame_lp_siobhan} [Anything of Siobhan Doyle's?] -> kwame_lp_siobhan_give

=== kwame_lp_quayle_give ===
~ kwame_lp_quayle = true
#give_item:clipboard:lodge_lv_quayle_3
Kwame Mensah: The vote of thanks card, hers. Leave it well inside her room where she'll see it, not in a doorway.
-> kwame_lp_menu

=== kwame_lp_menon_give ===
~ kwame_lp_menon = true
#give_item:pnw_batteries:lodge_lv_menon_3
Kwame Mensah: Microphone batteries, Ravi's. Leave them well inside his room where he'll see them, not in a doorway.
-> kwame_lp_menu

=== kwame_lp_oduya_give ===
~ kwame_lp_oduya = true
#give_item:gloves_box:lodge_lv_oduya_3
Kwame Mensah: The display case gloves, Delphine's. Leave them well inside her room where she'll see them, not in a doorway.
-> kwame_lp_menu

=== kwame_lp_wrona_give ===
~ kwame_lp_wrona = true
#give_item:checklist:lodge_lv_wrona_3
Kwame Mensah: The pilots' night rota, Tomasz's. Leave it well inside his room where he'll see it, not in a doorway.
-> kwame_lp_menu

=== kwame_lp_hargreaves_give ===
~ kwame_lp_hargreaves = true
#give_item:office-misc-pens:lodge_lv_hargreaves_3
Kwame Mensah: The signing pen; Mei Lin had it last. Leave it well inside her room where she'll see it, not in a doorway.
-> kwame_lp_menu

=== kwame_lp_siobhan_give ===
~ kwame_lp_siobhan = true
#give_item:book:lodge_lv_siobhan_3
Kwame Mensah: The raffle book, Siobhan's. Leave it well inside her room where she'll see it, not in a doorway.
-> kwame_lp_menu

=== kwame_leave ===
Kwame Mensah: Mind how you go. And don't try the rum. #exit_conversation
-> hub.topics
