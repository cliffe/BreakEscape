// The lodge's in-person opening (owner, 27 Dec; plan: tmp/handover/eh1/inperson/PLAN.md).
// One conversation, played once at the start by a timedConversation. The handler tells it:
// first as the narrator, afterwards, over two pictures; then in person, in the room.
// Nine spoken lines and one choice. The key is never put into words here: when this chat
// closes, a mapping on conversation_closed opens the real casebook with the key showing
// (openKey), so the player sees this game's own key, whatever its rule.
//
// Wording held for the scenario file (see PLAN.md, WAITING):
//   Version B of the first and third narrator lines, if SAFETYNET's file said ENTROPY:
//     SAFETYNET sent us to this harbour town because ENTROPY seemed to be moving money through a members' club.
//     What we didn't know was that ENTROPY had nothing to do with it. I would have brought a warmer coat.
//   "casebook" matches the HUD button's label; the owner's draft said "journal".

-> opening

=== opening ===
Background[assets/backgrounds/rooms/eh_lodge_quay_blended.png]
Narrator[none]: SAFETYNET sent us to this harbour town to look into a members' club and its accounts.
Narrator[none]: The club called itself The Athenaeum of Maritime Antiquities. It owned a great many old maps.
Background[assets/backgrounds/rooms/eh_lodge_hall_blended.png]
Narrator[none]: What we didn't know was that the accounts were the least strange thing about it. I would have brought a warmer coat.
Background[room]
Right. There's a cult hiding inside this club, and it's holding a rite at high tide tonight.
We need to work out who's in it before the water comes up.
* [What does the rite do?]
    I don't know, and I'd rather we never found out.
* [How do I spot them?]
    They look like everyone else, so looking won't help.
- Our research turned up the signs that give them away. They're in the key. Check what you find on each member against it.
Open your casebook any time to see what clues you've found.
Here's the key. Read it, then go and be charming.
# set_global:ded_l_opening_done:true # exit_conversation
-> END
