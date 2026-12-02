// SC2 "Lamplight": Mr Dunmore, the curator (witness and the vouch channel). Stub per SC2_CASE_SHEET.md section 11.1.
// Two clue topics, each naming all four members once (two granting lines, two neutral); one free lore topic;
// four vouch knots (the trust verdict); the kind word lends the security office key inside { sc2_curator_thanked: }.
// The first clue question is free, each later one costs 15 (charge). Lines are placeholders for the ink agent.
EXTERNAL se_influence(delta, reason)
VAR sc2_curator_influence = 0
VAR sc2_curator_questions = 0
VAR sc2_curator_wary = false
VAR sc2_curator_reported = false
VAR sc2_curator_kind_given = false
VAR sc2_curator_thanked = false
VAR deduction_closed = false
VAR deduction_verdict_sc2_archivist = ""
VAR deduction_verdict_sc2_collector = ""
VAR deduction_verdict_sc2_lecturer = ""
VAR deduction_verdict_sc2_caretaker = ""
VAR sc2_vouched_archivist = false
VAR sc2_vouched_collector = false
VAR sc2_vouched_lecturer = false
VAR sc2_vouched_caretaker = false
VAR se_intel_sc2_archivist_where = false
VAR se_intel_sc2_collector_where = false
VAR se_intel_sc2_lecturer_where = false
VAR se_intel_sc2_caretaker_where = false

=== function se_influence(delta, reason) ===
// Fallback only: the real binding does the work.
~ return 0

=== start ===
Mr Dunmore: Welcome to the late opening. Mind the coats, and please do not touch the exhibits.
Mr Dunmore: Placeholder second line of the welcome.
-> hub.topics

=== hub ===
{ deduction_closed:
    Mr Dunmore: Placeholder: the night is out of my hands now.
- else:
    { sc2_curator_wary:
        Mr Dunmore: Placeholder: a cooler re-entry line.
    - else:
        Mr Dunmore: Placeholder: yes? How may I help?
    }
}
-> topics

= topics
+ {not se_intel_sc2_collector_where or not se_intel_sc2_lecturer_where} [Who sat through the lecture?] -> ask_hall
+ {not se_intel_sc2_archivist_where or not se_intel_sc2_caretaker_where} [Who went down the Undercroft stair?] -> ask_stair
+ [Tell me about the Society.] -> ask_society
+ {not sc2_curator_kind_given} [Thank you for keeping the annex open on a night like this.] -> kind_word
+ {deduction_verdict_sc2_archivist == "" and not deduction_closed} [I'll vouch for Ines Calloway. This can't be taken back.] -> vouch_archivist
+ {deduction_verdict_sc2_collector == "" and not deduction_closed} [I'll vouch for Barnaby Quist. This can't be taken back.] -> vouch_collector
+ {deduction_verdict_sc2_lecturer == "" and not deduction_closed} [I'll vouch for Thea Morrow. This can't be taken back.] -> vouch_lecturer
+ {deduction_verdict_sc2_caretaker == "" and not deduction_closed} [I'll vouch for Silas Penhallow. This can't be taken back.] -> vouch_caretaker
+ [Leave it there.] -> leave

=== ask_hall ===
{ sc2_curator_wary:
    -> wary
}
Mr Dunmore: Mr Quist sat in the front row throughout. I saw him there. #grant_fact:sc2_collector_where
Mr Dunmore: Dr Morrow gave the lecture, naturally. #grant_fact:sc2_lecturer_where
Mr Dunmore: Staff do not sit in. I could not say where Miss Calloway or Penhallow were at that hour.
-> charge

=== ask_stair ===
{ sc2_curator_wary:
    -> wary
}
Mr Dunmore: Miss Calloway went down at ten past eight. The stores are hers. #grant_fact:sc2_archivist_where
Mr Dunmore: Penhallow went down after her, with his keys. #grant_fact:sc2_caretaker_where
Mr Dunmore: Guests are not allowed down. Mr Quist and Dr Morrow could not have, unless they slipped past me at the coats.
-> charge

=== ask_society ===
Mr Dunmore: Placeholder: the Society's founding, and the old rule that the Undercroft stays shut on late openings.
Mr Dunmore: Placeholder: Miss Calloway, Mr Quist, Dr Morrow and Penhallow are all members, of long or short standing.
-> hub.topics

=== wary ===
Narrator: Mr Dunmore polishes his spectacles and stops answering.
Mr Dunmore: I have answered enough on that subject. I would thank you to let it rest.
-> hub.topics

=== charge ===
~ temp was_wary = sc2_curator_wary
~ sc2_curator_questions += 1
{ sc2_curator_questions > 1:
    ~ se_influence(-15, "pressed")
}
{ sc2_curator_wary and not was_wary:
    Narrator: Mr Dunmore straightens the coat tickets on the counter.
}
-> hub.topics

=== kind_word ===
~ sc2_curator_kind_given = true
~ se_influence(15, "kind_word")
~ sc2_curator_thanked = true
Mr Dunmore: Placeholder: well. Thank you. Few notice. #set_global:sc2_curator_thanked:true
{ sc2_curator_thanked:
    Mr Dunmore: Placeholder: the guard is on his round and the cameras are in there. Take the security office key. #give_item:key
}
Mr Dunmore: Placeholder: do bring it back.
-> hub.topics

=== vouch_archivist ===
~ sc2_vouched_archivist = true
Narrator: You give Mr Dunmore the name of Miss Calloway. #set_global:sc2_vouched_archivist:true #verdict:trust:sc2_archivist
Mr Dunmore: Placeholder: I shall write Miss Calloway in the members' book, and send them down with you when it is time.
Mr Dunmore: Placeholder second line.
-> hub.topics

=== vouch_collector ===
~ sc2_vouched_collector = true
Narrator: You give Mr Dunmore the name of Mr Quist. #set_global:sc2_vouched_collector:true #verdict:trust:sc2_collector
Mr Dunmore: Placeholder: I shall write Mr Quist in the members' book, and send them down with you when it is time.
Mr Dunmore: Placeholder second line.
-> hub.topics

=== vouch_lecturer ===
~ sc2_vouched_lecturer = true
Narrator: You give Mr Dunmore the name of Dr Morrow. #set_global:sc2_vouched_lecturer:true #verdict:trust:sc2_lecturer
Mr Dunmore: Placeholder: I shall write Dr Morrow in the members' book, and send them down with you when it is time.
Mr Dunmore: Placeholder second line.
-> hub.topics

=== vouch_caretaker ===
~ sc2_vouched_caretaker = true
Narrator: You give Mr Dunmore the name of Penhallow. #set_global:sc2_vouched_caretaker:true #verdict:trust:sc2_caretaker
Mr Dunmore: Placeholder: I shall write Penhallow in the members' book, and send them down with you when it is time.
Mr Dunmore: Placeholder second line.
-> hub.topics

=== leave ===
Mr Dunmore: Placeholder: I shall be here, minding the coats. #exit_conversation
-> hub.topics
