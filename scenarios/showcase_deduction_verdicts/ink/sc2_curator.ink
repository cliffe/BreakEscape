// SC2 "Lamplight": Mr Dunmore, the curator (witness and the vouch channel). SC2_CASE_SHEET.md section 11.1.
// Two clue topics, each naming all four members once (two granting lines, two neutral); one free lore topic;
// four vouch knots (the trust verdict), each a confirm with "Not yet." first; the kind word lends the security
// office key inside { sc2_curator_thanked: }. The first clue question is free, each later one costs 15 (charge).
// The vouch records which member was vouched for in sc2_vouched_<role> (the curator's own act global; HaX's lantern line reads sc2_lifted and sc2_inside_help, not this).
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
Mr Dunmore: Good evening, and welcome to the Pale Lantern Society's late opening. Dunmore, curator of the annex.
Mr Dunmore: I am minding the foyer and the coats. Please do not touch the exhibits. Several are older than the building.
-> hub.topics

=== hub ===
{ deduction_closed:
    Mr Dunmore: It is out of my hands now. Whatever waits below, I trust you to deal with it properly.
    { sc2_vouched_archivist:
        Mr Dunmore: Miss Calloway is in my book. She has gone down ahead of you.
    }
    { sc2_vouched_collector:
        Mr Dunmore: Mr Quist is in my book. He has gone down ahead of you.
    }
    { sc2_vouched_lecturer:
        Mr Dunmore: Dr Morrow is in my book. She has gone down ahead of you.
    }
    { sc2_vouched_caretaker:
        Mr Dunmore: Penhallow is in my book. He has gone down ahead of you.
    }
- else:
    { sc2_curator_wary:
        Mr Dunmore: Yes? Briefly, if you would. I have coats to mind.
    - else:
        Mr Dunmore: Yes? How may I help? Do mind the display case. It was dusted this morning.
    }
}
-> topics

= topics
+ {not se_intel_sc2_collector_where or not se_intel_sc2_lecturer_where} [Who sat through the lecture?] -> ask_hall
+ {not se_intel_sc2_archivist_where or not se_intel_sc2_caretaker_where} [Who went down the Undercroft stair?] -> ask_stair
+ [Tell me about the Society.] -> ask_society
+ {not sc2_curator_kind_given} [Thank you for keeping the annex open on a night like this.] -> kind_word
+ {deduction_verdict_sc2_archivist == "" and not deduction_closed} [I'd like to vouch for Ines Calloway.] -> vouch_archivist
+ {deduction_verdict_sc2_collector == "" and not deduction_closed} [I'd like to vouch for Barnaby Quist.] -> vouch_collector
+ {deduction_verdict_sc2_lecturer == "" and not deduction_closed} [I'd like to vouch for Thea Morrow.] -> vouch_lecturer
+ {deduction_verdict_sc2_caretaker == "" and not deduction_closed} [I'd like to vouch for Silas Penhallow.] -> vouch_caretaker
+ [Leave it there.] -> leave

=== ask_hall ===
{ sc2_curator_wary:
    -> wary
}
Mr Dunmore: Mr Quist sat in the front row throughout. He always does. He paid for the row. #grant_fact:sc2_collector_where
Mr Dunmore: Dr Morrow gave the lecture, naturally. Very lively. A great many slides. #grant_fact:sc2_lecturer_where
Mr Dunmore: Staff do not sit in. Whether Miss Calloway or Penhallow looked in at the hall, I could not say.
-> charge

=== ask_stair ===
{ sc2_curator_wary:
    -> wary
}
Mr Dunmore: Miss Calloway went down at ten past eight. The stores are hers. #grant_fact:sc2_archivist_where
Mr Dunmore: Penhallow went down a minute after her, with his keys. #grant_fact:sc2_caretaker_where
Mr Dunmore: Guests are not allowed down. Mr Quist and Dr Morrow could not have, unless they slipped past me at the coats.
-> charge

=== ask_society ===
Mr Dunmore: Founded in 1851 to study the folk lanterns of the moor. We collect them, we catalogue them, and we do not light them.
Mr Dunmore: The Undercroft stays shut on late openings. An old rule, older than me, and I am not young.
Mr Dunmore: Mr Quist and Miss Calloway are members of long standing. Penhallow and Dr Morrow are newer, by the Society's slow clock.
Mr Dunmore: Penhallow kept our boilers for twenty years before he joined, and two since. The building knew him long before the Society did.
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
Mr Dunmore: Well. Thank you. Hardly anyone notices the man at the coats. #set_global:sc2_curator_thanked:true
{ sc2_curator_thanked:
    Mr Dunmore: The guard is on his round, and the cameras are in his office. Take the security office key. #give_item:key
    Mr Dunmore: Do bring it back. It is the only one, and he sulks.
}
Mr Dunmore: Now. Was there anything else?
-> hub.topics

=== vouch_archivist ===
Mr Dunmore: Vouch for Miss Calloway? Her name goes in the members' book, and she goes down with you. Be sure of her.
+ [Not yet.] -> hub.topics
+ {deduction_verdict_sc2_archivist == "" and not deduction_closed} [Vouch for her. This can't be taken back.] -> go

= go
~ sc2_vouched_archivist = true
Narrator: You give Mr Dunmore the name of Miss Calloway. #set_global:sc2_vouched_archivist:true #verdict:trust:sc2_archivist
Mr Dunmore: Miss Calloway. There. In ink, and the Society does not own an eraser.
Mr Dunmore: She will go down with you when it is time.
-> hub.topics

=== vouch_collector ===
Mr Dunmore: Vouch for Mr Quist? His name goes in the members' book, and he goes down with you. Be sure of him.
+ [Not yet.] -> hub.topics
+ {deduction_verdict_sc2_collector == "" and not deduction_closed} [Vouch for him. This can't be taken back.] -> go

= go
~ sc2_vouched_collector = true
Narrator: You give Mr Dunmore the name of Mr Quist. #set_global:sc2_vouched_collector:true #verdict:trust:sc2_collector
Mr Dunmore: Mr Quist. There. In ink, and the Society does not own an eraser.
Mr Dunmore: He will go down with you when it is time.
-> hub.topics

=== vouch_lecturer ===
Mr Dunmore: Vouch for Dr Morrow? Her name goes in the members' book, and she goes down with you. Be sure of her.
+ [Not yet.] -> hub.topics
+ {deduction_verdict_sc2_lecturer == "" and not deduction_closed} [Vouch for her. This can't be taken back.] -> go

= go
~ sc2_vouched_lecturer = true
Narrator: You give Mr Dunmore the name of Dr Morrow. #set_global:sc2_vouched_lecturer:true #verdict:trust:sc2_lecturer
Mr Dunmore: Dr Morrow. There. In ink, and the Society does not own an eraser.
Mr Dunmore: She will go down with you when it is time.
-> hub.topics

=== vouch_caretaker ===
Mr Dunmore: Vouch for Penhallow? His name goes in the members' book, and he goes down with you. Be sure of him.
+ [Not yet.] -> hub.topics
+ {deduction_verdict_sc2_caretaker == "" and not deduction_closed} [Vouch for him. This can't be taken back.] -> go

= go
~ sc2_vouched_caretaker = true
Narrator: You give Mr Dunmore the name of Penhallow. #set_global:sc2_vouched_caretaker:true #verdict:trust:sc2_caretaker
Mr Dunmore: Penhallow. There. In ink, and the Society does not own an eraser.
Mr Dunmore: He will go down with you when it is time.
-> hub.topics

=== leave ===
Mr Dunmore: Very good. I shall be here, minding the coats. #exit_conversation
-> hub.topics
