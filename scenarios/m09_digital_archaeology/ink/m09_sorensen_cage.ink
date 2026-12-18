// ===========================================
// m09 Digital Archaeology: Margaret Sorensen in the cage (person-chat)
// Group B, B4. CONTRACT.md §3.3. Beat 2.1 step 6; MC §4.3.
// NPC id: sorensen, at the shredder's feed. Entry knot: start.
// She keeps feeding. An arrest doesn't stop her; SAFETYNET can't arrest.
// No fight button: a knock-out is the player's own blow, and HaX's
// npc_ko:sorensen mapping sets the fate.
// After "Give me a pencil" she says nothing more (SE §3; B-5): every later
// beat is a Narrator line.
// ===========================================

INCLUDE m09_carryover_vars.ink

// Scenario globals (CONTRACT §5.3).
VAR sorensen_fate = "left"
VAR nightshade_file_held = false
VAR ledger_read_heard = false
VAR hatch_asked_wren = false
VAR legacy_clock_run = false

// Ink-local.
VAR cage_met = false
VAR cage_asked_wren = false
VAR hub_quiet = false
// Full-route playtest #7: closes the stamp line at once (the #set_global of
// sorensen_fate reaches the story too late for the next menu).
VAR talked_down = false
// Playtest phase 5 m-8: the refusal is heard once, so the button doesn't loop.
VAR stop_asked = false

=== start ===
{cage_met or sorensen_fate != "left": -> hub}
// Puzzle chains R7 m2: cage_met is set after the opening, so a reload mid-opening replays it.
Narrator: She feeds another sheaf into the shredder and doesn't turn round.
Margaret Sorensen: Everyone ENTROPY ever placed is filed in this room, dear. By morning, I'll be the only index you can ask. #delivery: gentle, almost kind, without looking up
Margaret Sorensen: Paper was the only thing that could ever have hurt them. So the paper goes.
// Playtest R1 B-m2: Torres only for a player who played m05.
{m05_completed:
    Margaret Sorensen: Torres cost us one hospital bill, and he got us within an afternoon of a nation's dispatch keys. I'd call that good value. So would you, if you were honest.
}
~ cage_met = true
// Scenario design R2 n2: with the file in hand, the hub's glance plays after her opening.
{nightshade_file_held: -> hub | -> back}

=== back ===
~ hub_quiet = true
-> hub

=== hub ===
// Re-entry tracks sorensen_fate. Once talked, she has no more speech.
{not hub_quiet:
    {
    - sorensen_fate == "talked" or talked_down:
        Narrator: She's writing in pencil, box by box. She doesn't look up.
    // Scenario design R1 m2 (MC §4.3: she notices the file; HaX names nothing).
    - nightshade_file_held and sorensen_fate == "left":
        Narrator: Her eyes go to the file in your hand, and back to the feed.
    - else:
        Margaret Sorensen: {&Another box.|Keep your sleeves away from the feed.|You're standing in my light.}
    }
}
~ hub_quiet = false
+ {sorensen_fate == "left" and not talked_down and not stop_asked} [It's over. Step away from the feed.]
    ~ stop_asked = true
    Narrator: She doesn't look up.
    Margaret Sorensen: When I've finished, dear. You'll want the list to be complete.
    -> back
// The lever (MC §4.3): her own pencilled query says the plan cabinet wasn't
// on the schedule. Shown only with Nightshade's file in hand. The player
// asks; she names the cabinet and the Architect herself (S3-12), so "he"
// can't be read as Nightshade.
+ {nightshade_file_held and sorensen_fate == "left" and not talked_down} [Whose papers aren't on your list tonight?]
    ~ talked_down = true
    // Puzzle chains R8 m1: the fate rides the first line of the reply, so an Esc or a
    // reload on the narrator line can't leave talked_down set and the fate unset.
    #set_global:sorensen_fate:talked
    {legacy_clock_run:
        Narrator: She reads the label on the file in your hand. The shredder has already taken the legacy box.
    - else:
        Narrator: She reads the label on the file in your hand, and puts the sheaf back in the box.
    }
    Margaret Sorensen: The plan cabinet's. The Architect's own papers. I asked about them in the margin, and nobody answered. So only mine burn.
    Margaret Sorensen: The rest of the night can wait. I will not burn what he left.
    {legacy_clock_run:
        Margaret Sorensen: The Architect's papers stay. Give me a pencil. I'll write down what I've destroyed, accurately.
    - else:
        Margaret Sorensen: Give me a pencil. I'll write down what I've destroyed, accurately.
    }
    // Stage 8 M-03 (ruling 2): the room's ambient shredder keeps sounding, so
    // the line stops the feeding, not the noise.
    Narrator: She takes her hand off the feed. The shredder runs on, empty.
    -> back
+ {ledger_read_heard and sorensen_fate == "left" and not talked_down and not cage_asked_wren and not hatch_asked_wren} [Who's WREN?]
    ~ cage_asked_wren = true
    Margaret Sorensen: I keep records. I don't read them aloud.
    -> back
+ [I'm done here.]
    {sorensen_fate == "talked" or talked_down:
        Narrator: She keeps writing.
    - else:
        // Playtest R1 B-m1: was "The gate sticks."
        Margaret Sorensen: Pull the gate shut on your way out.
    }
    #exit_conversation
    -> back
