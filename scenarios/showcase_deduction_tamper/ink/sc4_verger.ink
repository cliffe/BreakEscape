// SC4 "The Vigil": Bertram Oakes, verger, who keeps the minutes (suspect). Structure per SC4_CASE_SHEET.md section 11.2:
// the same shape as the other three members (one guarded topic, one warm topic, a two-step accuse with
// "Not yet." first, no grants, no tags but #verdict:accuse and #exit_conversation). Generated from one
// template so every member's shape, line count and choice order match; the voice never decides guilt.
VAR deduction_closed = false
VAR deduction_verdict_sc4_verger = ""

=== start ===
{ deduction_closed:
    -> after_close
}
Bertram Oakes: Evening. Mind the flagstones. I've patched round that crack since before you were born, and it's still winning.
-> hub.topics

=== hub ===
{ deduction_closed:
    -> after_close
}
Bertram Oakes: You again. The roof won't wait, and the minutes won't write themselves.
-> topics

= topics
+ [Where were you before the vigil?] -> ask_before
+ [Tell me about the chapter-house roof.] -> ask_own
+ {deduction_verdict_sc4_verger == "" and not deduction_closed} [I'm naming you to the wardens.] -> accuse_warn
+ [Leave it there.] -> leave

=== ask_before ===
Bertram Oakes: Where does a verger ever go? Up ladders and down stairs. Is that a crime now?
Bertram Oakes: I keep the keys and I keep the minutes. Ask them; their memories are better than mine.
-> hub.topics

=== ask_own ===
Bertram Oakes: Thirty years I've patched the chapter-house roof. Every winter it finds a new place to weep.
Bertram Oakes: Last winter it wept on the crypt stair, and nobody could find the leak. The Chapter calls it heritage.
-> hub.topics

=== accuse_warn ===
Narrator: Naming Bertram Oakes to the wardens cannot be undone. The nave will hear, and a record will burn for it.
+ [Not yet.] -> hub.topics
+ [Name them. It can't be undone.] -> accuse

=== accuse ===
Narrator: You give the wardens a name. #verdict:accuse #set_global:sc4_bell_verger_tolled:true
Bertram Oakes: My name, then. Well. I've been called worse, by better, in colder weather.
Bertram Oakes: The roof still leaks whoever they come for. I'll be by the buckets.
-> hub.topics

=== leave ===
Bertram Oakes: Mind the buckets on your way. The tin one by the font is older than I am. #exit_conversation
-> hub.topics

=== after_close ===
Bertram Oakes: The vigil's going down. I'll lock up behind it, like always.
+ [Goodnight.]
    Bertram Oakes: Goodnight. #exit_conversation
    -> after_close
