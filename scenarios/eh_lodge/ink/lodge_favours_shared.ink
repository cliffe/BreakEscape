// Shared by the five guests' favours (words: WORDS_V4). INCLUDE this file; it has no conversation of its own.
// A guest passes its pq_<guest>_wants value, the clue id of the piece it was dealt.

// The first half of the risk line, the same in every deal. Call as a tunnel: -> fav_risk_piece(x) ->
=== fav_risk_piece(clue) ===
{ clue:
- "key_bells":
    Narrator: The Saltings bell calls Father Dagon up.
- "int_charts":
    Narrator: The 1801 chart shows where Father Dagon sleeps.
- "key_towns":
    Narrator: The map of Old Ravensey shows the road Father Dagon walks in by.
- "int_diving":
    Narrator: Father Dagon can see up through the helmet faceplate.
- "int_songs":
    Narrator: The songs that wake Father Dagon need the concertina.
- "int_finds":
    Narrator: Father Dagon's font was filled from the clay jar.
- "int_bottles":
    Narrator: The seal on the ship in the bottle keeps Father Dagon under.
- "int_lighthouses":
    Narrator: The lighthouse album tells you how to turn Father Dagon back.
}
->->

// The lock on the way to a piece, glued onto each guest's "Where should I look" line. It names the kind of lock
// and a way every role has, never a code.
=== function fav_lock_clause(clue) ===
{ clue:
- "key_bells": ~ return "The case has a key lock, so you'll want a key or picks."
- "key_towns": ~ return "It has a number lock, and the raffle printer keeps a list of what it's printed."
- "int_diving": ~ return "It has a number lock, and the raffle printer keeps a list of what it's printed."
- "int_charts": ~ return "Her drawer isn't locked."
- "int_songs": ~ return "The vestry door reads fingerprints, so you'll want a print kit, and the front desk has the chest's number."
- "int_finds": ~ return "The vestry door reads fingerprints, so you'll want a print kit, and the front desk has the chest's number."
- "int_bottles": ~ return "The cloakroom door has a key lock, so you'll want a key or picks."
- "int_lighthouses": ~ return "The office door needs a staff card; there's a spare in the key safe."
- else: ~ return ""
}

// The piece's short name, for guests' text-only lines.
=== function fav_piece_name(clue) ===
{ clue:
- "key_bells": ~ return "the Saltings bell"
- "int_charts": ~ return "the 1801 chart"
- "key_towns": ~ return "the map of Old Ravensey"
- "int_diving": ~ return "the helmet faceplate"
- "int_songs": ~ return "the concertina"
- "int_finds": ~ return "the clay jar handle"
- "int_bottles": ~ return "the ship in the bottle"
- "int_lighthouses": ~ return "the lighthouse album"
- else: ~ return "the piece"
}
