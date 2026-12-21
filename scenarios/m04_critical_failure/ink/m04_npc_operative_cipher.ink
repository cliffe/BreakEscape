// ===========================================
// OPERATIVE CIPHER - ENTROPY, Battery Hall 1
// Mission 4: Critical Failure
//
// Combat is the engine's (behavior.hostile + the #hostile tag). This script is
// only the reachable part: the detection beat and a short standoff, each ending
// in the handoff to the fight.
//
// PASS 2: the old post-KO surrender/interrogation hubs (cipher_down,
// cipher_interrogation, cipher_secured_hub) were removed. A KO'd NPC is
// non-interactable (interactions.js:1690) and there is no non-lethal subdue
// mechanic, so none of that content could ever be reached. Since PASS 3 (P3)
// Cipher carries no card and his fight is optional; neutralize_operative_cipher
// is completed by the engine's taskOnKO.
// Cipher's intel note (itemsHeld) still carries the same information.
// ===========================================

VAR cipher_alerted_team = false
VAR radio_interrupted = false
// PASS 4 (fixes 6-7). Globals, synced. cipher_walked: he left when told about
// the night crew (hidden by his setVisible mapping). cell_alerted: his radio
// call got out, so Relay is waiting in Hall 2.
VAR cipher_walked = false
VAR cell_alerted = false
// Pass 5 decision 1: if Vance has sounded the evacuation, the crew is already
// out, so the "go and look" line changes. Read only.
VAR crew_warned = false
VAR hydrogen_alarm = false              // global; Hall 2's hydrogen panel has gone amber
VAR racks_vented = false                // global; Bank B has vented
VAR crew_hurt = false                    // global; Dee taken, so eight in Hall 2 not nine
VAR crew_hint_texted = false             // global; HaX has named the night crew
VAR crew_discussed = false               // global; Vance has named the night crew

=== start ===
{cipher_walked: -> cipher_gone}
{radio_interrupted or cipher_alerted_team: -> cipher_standoff}
-> cipher_detection

// ===========================================
// DETECTION
// ===========================================

=== cipher_detection ===
Narrator: He's up the rack row, a handset already half out of its clip.

ENTROPY Operative 'Cipher': Hey. Hey! This bay's locked off for maintenance. Who signed you in?

* [Regulator. Albion's expecting me. Check your list.]
    ENTROPY Operative 'Cipher': Nobody told me about a regulator.
    -> cipher_alerts_team

* [Put the radio down.]
    ~ radio_interrupted = true
    Narrator: You close the distance before the handset clears its clip. He freezes with it against his chest.
    ENTROPY Operative 'Cipher': You're fast.
    -> cipher_standoff

* {hydrogen_alarm and not racks_vented} [Bank B's alarm is going. You want to be on a radio right now?]
    ~ radio_interrupted = true
    Narrator: It lands. His eyes go to the hydrogen panel over your shoulder, and the handset stops moving.
    ENTROPY Operative 'Cipher': Verdomme. That panel's amber. That panel is not supposed to be amber.
    -> cipher_standoff

* {racks_vented} [Bank B's gone. You want to be on a radio right now?]
    ~ radio_interrupted = true
    Narrator: It lands. His eyes go to the hydrogen panel over your shoulder, and the handset stops moving.
    ENTROPY Operative 'Cipher': Verdomme. That's B gone. That was never the plan.
    -> cipher_standoff

// ===========================================
// HE GETS THE CALL OUT
// ===========================================

=== cipher_alerts_team ===
~ cipher_alerted_team = true
~ cell_alerted = true

ENTROPY Operative 'Cipher': Voltage, Hall 1. We've got a live one.

Narrator: The handset squawks once and goes dead. He drops it and squares up.

ENTROPY Operative 'Cipher': Wrong night to come looking.

#hostile
#exit_conversation
-> DONE

// ===========================================
// STANDOFF - the radio is stalled, nothing is settled
// ===========================================

=== cipher_standoff ===
ENTROPY Operative 'Cipher': So what happens now?

* [Whatever Voltage told you this was, the racks vent hydrogen. People die.]
    -> cipher_doubt

+ [Say nothing.]
    Narrator: The pause stretches. He makes his decision before you make yours.
    ENTROPY Operative 'Cipher': No.
    -> cipher_refuses

=== cipher_refuses ===
ENTROPY Operative 'Cipher': I'm not walking. Not tonight.

#hostile
#exit_conversation
-> DONE

=== cipher_doubt ===
ENTROPY Operative 'Cipher': Nobody's in the halls at night. It's why we do it then.

Narrator: He says it too fast.

* {not crew_warned and (crew_hint_texted or crew_discussed)} [There's a night crew in Hall 2. Go and look.]
    ENTROPY Operative 'Cipher': ...You're lying.
    Narrator: His eyes go to the Hall 2 door, and stay there.
    -> cipher_walks

* {not crew_warned and not crew_hint_texted and not crew_discussed} [Hall 2 is cooking, and you're on this site too.]
    ENTROPY Operative 'Cipher': ...You're guessing.
    Narrator: His eyes go to the Hall 2 door, and stay there.
    -> cipher_walks

* {crew_warned} [Hear that klaxon? {crew_hurt:Eight|Nine} people just walked out of Hall 2.]
    ENTROPY Operative 'Cipher': ...{crew_hurt:Eight|Nine}?
    Narrator: His eyes go to the Hall 2 door, and stay there.
    -> cipher_walks

* [Ask Voltage yourself.]
    Narrator: He raises the handset again.
    ENTROPY Operative 'Cipher': I will.
    -> cipher_alerts_team

// PASS 4 fix 7: the words land. He goes to look, and doesn't come back. The
// global is set last, because its mapping hides him at once.
=== cipher_walks ===
// Fix pass 2026-10-17 (regression F2): after a Restart his radio call still
// stands (cell_alerted), so "unradioed" only when the call never got out.
{ cell_alerted:
    Narrator: He clips the handset back on his belt and walks for the Hall 2 door.
- else:
    Narrator: He clips the handset back on his belt without calling it in, and walks for the Hall 2 door.
}
#complete_task:neutralize_operative_cipher
~ cipher_walked = true
#exit_conversation
-> cipher_gone

// Resting knot (lesson 21): he is hidden, but the story never ends.
=== cipher_gone ===
+ [(He's gone.)]
    #exit_conversation
    -> cipher_gone
