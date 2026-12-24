// Sam Mehta, in person in the foyer (NPC id: sam_foyer). Sam's part of the
// ending is spoken inside Leah's closing talk (leah_foyer.ink); this is only
// a resting line if the player talks to Sam directly. No pronoun for Sam.

// Scenario globals
VAR mission_done = false

// Sam's own flags (foyer record)
VAR quiet = false

-> start

=== start ===
-> hub

=== hub ===
{
- quiet:
    ~ quiet = false
- mission_done:
    sam_foyer: Thanks for tonight. Get home safe.
- else:
    sam_foyer: Leah's got something to say. Go on, talk to her. #delivery: quietly, smiling
}
+ [See you, Sam.]
    sam_foyer: See you.
    #exit_conversation
    ~ quiet = true
    -> hub
