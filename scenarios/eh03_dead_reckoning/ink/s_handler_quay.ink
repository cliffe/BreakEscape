// The Handler in person on the quay: the opening only. Opens by itself at the start (timedConversation on
// handler_quay, skipIfGlobal s_briefing_done). He is ashore, so his record is hidden on the map (behavior.initiallyHidden)
// and never talkable; home knot `start` just closes. s_briefing_done is set on the closing tag line only, after the
// last spoken line, so a reload part-way picks up at the same line.
// Lines use the id prefix `handler_quay:` (shown as "Handler"): a plain "Handler:" matches the phone record's id first.
// Synced scenario global (also read by s_handler.ink)
VAR s_briefing_done = false
// Synced scenario global (also read by s_handler.ink)
VAR s_call_answered = false

=== start ===
#exit_conversation
-> DONE

=== opening ===
// Kits: s_call_answered lifts the hold on fights once this chat closes (t_s_hold_on_quay_close), even closed early.
~ s_call_answered = true
Background[assets/backgrounds/rooms/eh_lodge_quay.png]:
Narrator[none]: The captain of the Patience Orme, a cargo ship, asked SAFETYNET for help. Someone aboard kept pushing her off course, a little each watch.
Narrator[none]: Every change pointed at one patch of sea that the chart showed as empty. The crew called it the spot. The chart was wrong.
Narrator[none]: Your handler caught you on the quay before she sailed.
handler_quay: Five people aboard could be behind it. At least one of them is a cultist, and they want her at the spot.
handler_quay: You sail with them tonight. Find out who before she gets there, because you'll be aboard when she does.
handler_quay: They look like anyone else. You tell them by what they have, where they've been and what they're into.
// THE KEY (plan V3 section 9, DL10): the three profile texts, same words as scenario_brief and the casebook.
// s_handler.ink key_again repeats them word for word. If the profiles change, change these three lines.
handler_quay: Anyone with a carved stone weight is a cultist.
handler_quay: So is anyone who was at the stern rail tonight and is into the drowned bells. A lifeboat medal rules that out.
handler_quay: Or anyone with any three of these: the stern rail, the drowned bells, drowned villages, a wave tattoo.
handler_quay: Start with the web search on your laptop. Beatrix Lund is the only passenger, and her booking is online.
+ [You're not coming? #kind:ask]
    handler_quay: I get seasick. I'll be on the other end of your phone.
    -> sail
+ [Right. #kind:say]
    -> sail

= sail
// S2 "at sea": the quay picture stands in until a sea picture exists; swap the path here.
Background[assets/backgrounds/rooms/eh_lodge_quay.png]:
// No casebook-opening tag here: one on the last line reopened this chat when the board closed (#show_item only flashes the picture). The closing tags go on their
// own line after the last spoken one (on that line itself the chat would close before it shows). They set
// s_briefing_done and close the chat; handler_quay's conversation_closed mapping then opens the casebook with its
// key showing (openKey). See README_scenario_design.md, "Ending an opening chat on the casebook".
Narrator[none]: She sailed that evening, with you aboard. By midnight she was off course again. Your casebook has the three ways to tell, and room for whatever you find. #show_item:casebook
# set_global:s_briefing_done:true # exit_conversation
-> DONE
