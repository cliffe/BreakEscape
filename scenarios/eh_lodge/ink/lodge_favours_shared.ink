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

// The favour rule, said once per game: on the first favour the player accepts, from whichever guest.
// The caller works out first before setting its own yes global. Call as a tunnel: -> fav_rule_once(first) ->
=== fav_rule_once(first) ===
{ first:
    Narrator: If the person you're helping is a cultist, you're helping the tide too.
}
->->

// The lock on the way to a piece, glued onto each guest's "Where should I look" line. It names the kind of lock,
// never the furniture, a code or where a code is noted. Nothing for a piece that isn't locked away.
// FIX9: the two number-locked pieces name who to ask (Gwen gives the store code to any role); never the code.
=== function fav_lock_clause(clue) ===
{ clue:
- "key_bells": ~ return "It's locked away, so you'll want a key or picks."
- "key_towns": ~ return "It's locked away with a number lock. Gwen looks after the collection, so ask her."
- "int_diving": ~ return "It's locked away with a number lock. Gwen looks after the collection, so ask her."
- "int_charts": ~ return ""
- "int_songs": ~ return "The vestry door reads fingerprints, so you'll want a print kit, and there's a number lock too."
- "int_finds": ~ return "The vestry door reads fingerprints, so you'll want a print kit, and there's a number lock too."
- "int_bottles": ~ return "The cloakroom door has a key lock, so you'll want a key or picks."
- "int_lighthouses": ~ return "The office door needs a staff card; there's a spare in the key safe, which wants a PIN."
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

// Names the piece and place on the favour's task row: a tag on the yes, which the task's titleWhenGlobal reads.
// Call as a tunnel just before the yes line, so the tag goes out with it.

=== fav_row_menon(clue) ===
{ clue:
- "key_bells":
    # set_global:lodge_fav_menon_w_key_bells:true
- "key_towns":
    # set_global:lodge_fav_menon_w_key_towns:true
- "int_diving":
    # set_global:lodge_fav_menon_w_int_diving:true
- "int_charts":
    # set_global:lodge_fav_menon_w_int_charts:true
- "int_songs":
    # set_global:lodge_fav_menon_w_int_songs:true
- "int_finds":
    # set_global:lodge_fav_menon_w_int_finds:true
- "int_bottles":
    # set_global:lodge_fav_menon_w_int_bottles:true
- "int_lighthouses":
    # set_global:lodge_fav_menon_w_int_lighthouses:true
}
->->

=== fav_row_quayle(clue) ===
{ clue:
- "key_bells":
    # set_global:lodge_fav_quayle_w_key_bells:true
- "key_towns":
    # set_global:lodge_fav_quayle_w_key_towns:true
- "int_diving":
    # set_global:lodge_fav_quayle_w_int_diving:true
- "int_charts":
    # set_global:lodge_fav_quayle_w_int_charts:true
- "int_songs":
    # set_global:lodge_fav_quayle_w_int_songs:true
- "int_finds":
    # set_global:lodge_fav_quayle_w_int_finds:true
- "int_bottles":
    # set_global:lodge_fav_quayle_w_int_bottles:true
- "int_lighthouses":
    # set_global:lodge_fav_quayle_w_int_lighthouses:true
}
->->

=== fav_row_wrona(clue) ===
{ clue:
- "key_bells":
    # set_global:lodge_fav_wrona_w_key_bells:true
- "key_towns":
    # set_global:lodge_fav_wrona_w_key_towns:true
- "int_diving":
    # set_global:lodge_fav_wrona_w_int_diving:true
- "int_charts":
    # set_global:lodge_fav_wrona_w_int_charts:true
- "int_songs":
    # set_global:lodge_fav_wrona_w_int_songs:true
- "int_finds":
    # set_global:lodge_fav_wrona_w_int_finds:true
- "int_bottles":
    # set_global:lodge_fav_wrona_w_int_bottles:true
- "int_lighthouses":
    # set_global:lodge_fav_wrona_w_int_lighthouses:true
}
->->

=== fav_row_hargreaves(clue) ===
{ clue:
- "key_bells":
    # set_global:lodge_fav_hargreaves_w_key_bells:true
- "key_towns":
    # set_global:lodge_fav_hargreaves_w_key_towns:true
- "int_diving":
    # set_global:lodge_fav_hargreaves_w_int_diving:true
- "int_charts":
    # set_global:lodge_fav_hargreaves_w_int_charts:true
- "int_songs":
    # set_global:lodge_fav_hargreaves_w_int_songs:true
- "int_finds":
    # set_global:lodge_fav_hargreaves_w_int_finds:true
- "int_bottles":
    # set_global:lodge_fav_hargreaves_w_int_bottles:true
- "int_lighthouses":
    # set_global:lodge_fav_hargreaves_w_int_lighthouses:true
}
->->

=== fav_row_oduya(clue) ===
{ clue:
- "key_bells":
    # set_global:lodge_fav_oduya_w_key_bells:true
- "key_towns":
    # set_global:lodge_fav_oduya_w_key_towns:true
- "int_diving":
    # set_global:lodge_fav_oduya_w_int_diving:true
- "int_charts":
    # set_global:lodge_fav_oduya_w_int_charts:true
- "int_songs":
    # set_global:lodge_fav_oduya_w_int_songs:true
- "int_finds":
    # set_global:lodge_fav_oduya_w_int_finds:true
- "int_bottles":
    # set_global:lodge_fav_oduya_w_int_bottles:true
- "int_lighthouses":
    # set_global:lodge_fav_oduya_w_int_lighthouses:true
}
->->
