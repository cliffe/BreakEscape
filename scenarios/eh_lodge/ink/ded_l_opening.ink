// The lodge's in-person opening (owner, 27 Dec; plan: tmp/handover/eh1/inperson/PLAN.md).
// One conversation, played once at the start by ded_l_opening_handler's timedConversation. The handler tells it:
// first as the narrator, afterwards, over two pictures; then in person, on the quay.
// Eleven spoken lines and one choice. The key is never put into words here: when this chat
// closes, a mapping on conversation_closed opens the real casebook with the key showing
// (openKey), so the player sees this game's own key, whatever its rule. "The four signs" is
// the board's key heading (social.deduction strings.keyHeading); "casebook" is the HUD button's label.
// ENTROPY is named because SAFETYNET's file names it (the Mission Brief, the turn call); the turn call
// later says its only part was a sale, so the narration calls it "the least strange thing", not "nothing to do with it".
// The last step carries the tags only: eh_briefing_done and lodge_evening_started are what the old
// phone brief set at its end (task, clocks, turn call), so they move here unchanged.
// The NPC hides once this is done (scenario hiddenIf + setVisible); the guard below is a fallback.

VAR ded_l_opening_done = false // Synced scenario global

-> opening

=== opening ===
{ ded_l_opening_done:
    I'm on the phone from here on. Go on. #exit_conversation
    -> END
}
Background[assets/backgrounds/rooms/eh_lodge_quay_blended.png]
Narrator[none]: SAFETYNET sent us to this harbour town because ENTROPY, a criminal network, seemed to be moving money through a members' club.
Narrator[none]: The club called itself The Athenaeum of Maritime Antiquities.
Background[assets/backgrounds/rooms/eh_lodge_hall_blended.png]
Narrator[none]: What we didn't know was that ENTROPY was the least strange thing about it. I would have brought a warmer coat.
Background[room]
Right. There's a cult hiding inside this club, and it's holding a rite at high tide tonight.
We need to work out who's in it before the water comes up.
At nine-thirteen the tide bell rang, and my sensor saw the vestry door open.
* [What does the rite do?]
    I don't know, and I'd rather we never found out.
* [How do I spot them?]
    They look like everyone else. You won't pick them out by their faces.
- Our research turned up the signs that give them away. Check what you find on each member against them.
Open your casebook any time to see what clues you've found.
The foyer's north, through the porch. That door bolts behind you, so look around out here first.
As far as they know, you're hoping to join. Here's the key: the four signs. Read them, then go and be charming.
# set_global:ded_l_opening_done:true # set_global:eh_briefing_done:true # set_global:lodge_evening_started:true # exit_conversation
-> END
