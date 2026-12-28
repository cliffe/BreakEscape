// The opening, in person (OB2). The Handler, recounting it later, meets the player in the lobby. This contact is
// hidden (initiallyHidden) and exists only for this chat: it opens by itself at the start (timedConversation on
// v_handler_here, skipIfGlobal v_briefing_done). The phone Handler (v_handler.ink) does everything after it.
// v_call_answered is set on the first line, so a close part-way (X or Esc) still lifts the hold on fights.
// v_briefing_done is set after the last line, and the close then opens the casebook; a reload before then plays it all again.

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
Handler: Five people are staying or working here. At least one of them is a cultist.
Handler: Work out who before the town goes down to the harbour. Tonight, you're the visitor.
// THE KEY (K1, K2): these two lines stay together so a richer key can replace them. The phone Handler repeats them
// word for word (v_handler.ink, key_again): change both places together.
Handler: Our research turned up four signs. The roof door after midnight. Out to the harbour at night. Business that doesn't add up. High water ringed.
Handler: Any two of those four, and they're a cultist.
+ [And if I get it wrong? #kind:ask]
    Handler: Then someone innocent gets hurt, or a cultist walks free. Be sure before you swing.
    -> last
+ [Understood. #kind:say]
    -> last

= last
// The tags go on their own line after the last spoken one (on the spoken line they close the chat before it shows).
// v_briefing_done is set only here, once the last line has been reached; the chat then closes, and v_handler_here's
// conversation_closed mapping opens the casebook with its key showing. No trigger tag: one reopened the chat on close.
Handler: Knock out the cultists before you go to bed in room twelve. Everything you find goes in your casebook.
# set_global:v_briefing_done:true # exit_conversation
-> DONE
