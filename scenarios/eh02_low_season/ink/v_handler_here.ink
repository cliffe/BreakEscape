// The opening, in person (OB2). The Handler, recounting it later, meets the player in the lobby. This contact is
// hidden (initiallyHidden) and exists only for this chat: it opens by itself at the start (timedConversation on
// v_handler_here, skipIfGlobal v_briefing_done). The phone Handler (v_handler.ink) does everything after it.
// v_call_answered is set on the first line, so a close part-way (X or Esc) still lifts the hold on fights.
// v_briefing_done is set after the last line. A close part-way sets it too (the mission's conversation_closed mapping on
// v_handler_here), so either way the storm bar and its texts start and the casebook opens with the key showing. A reload
// before the chat closes plays the opening again.

VAR v_call_answered = false
VAR v_briefing_done = false

=== start ===
-> opening

=== opening ===
~ v_call_answered = true
Background[assets/backgrounds/rooms/eh_lodge_quay.png]
Narrator[none]: SAFETYNET sent us to Innsmouth, where visitors kept going missing from a hotel on the front.
Narrator[none]: What we didn't know was that nobody in town was looking for them.
Narrator[none]: That night was the Homecoming, when the whole town went down to the harbour to sing. I remember thinking it sounded charming.
Background[assets/backgrounds/rooms/eh_lodge_foyer.png]
Narrator[none]: I met you in the hotel lobby.
Handler: You made it. Good. Nobody else wanted this one.
Handler: Five people are staying or working here. At least one is a cultist, and tonight they mean to give the guests to the sea.
Handler: Work out who it is. Tonight you're a guest here, like them.
// THE KEY: the three profile texts from the brief, said once, here only. The phone Handler sends the player to the
// casebook instead of repeating them. If the profiles change, change these three lines.
Handler: Anyone with a pale-gold arm ring is a cultist.
Handler: So is anyone who was at the slipway last night and is into the drowned bells. A lifeboat medal rules that out.
Handler: Or anyone with three of these: the slipway, the drowned bells, drowned villages, a wave tattoo. It's all in your casebook. #show_item:casebook
+ [And if I get it wrong? #kind:ask]
    Handler: Then someone innocent gets hurt, or a cultist walks free. Be sure before you swing.
    -> last
+ [Understood. #kind:say]
    -> last

= last
// The tags go on their own line after the last spoken one (on the spoken line they close the chat before it shows).
// v_briefing_done is set here once the last line has been reached (a close part-way sets it from the mission); the chat
// then closes, and v_handler_here's conversation_closed mapping opens the casebook with its key showing. No trigger tag:
// one reopened the chat on close.
Handler: Knock out the cultists before you go to bed in room twelve.
Handler: Start with the case pack on your laptop. Guests leave things lying about. Check lost property, the trolley, the shelves. What you find goes in your casebook.
# set_global:v_briefing_done:true # exit_conversation
-> DONE
