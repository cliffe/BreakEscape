// SC4 "The Vigil": Pip Arden, the bell-ringer (witness). Structure per SC4_CASE_SHEET.md section 11.1.
// Stub: every knot, gate, grant and tag is present; the ink agent polishes the lines.
// Each clue topic names all four members: one granting line, three neutral. Every clue ask costs 15
// (charge, no free first ask). The three fadable grants sit in { not deduction_faded_<cell>: } blocks
// with a faded variant that grants nothing. Pip grants only what she saw herself.
EXTERNAL se_influence(delta, reason)
VAR sc4_ringer_influence = 0
VAR sc4_ringer_questions = 0
VAR sc4_ringer_wary = false
VAR sc4_ringer_reported = false
VAR sc4_ringer_kind_given = false
VAR sc4_ringer_thanked = false
VAR sc4_chalice_smudged = false
VAR deduction_closed = false
VAR se_intel_sc4_treasurer_key = false
VAR se_intel_sc4_verger_meeting = false
VAR se_intel_sc4_scholar_fund = false
VAR se_intel_sc4_choir_meeting = false
VAR deduction_faded_sc4_verger_meeting = false
VAR deduction_faded_sc4_scholar_fund = false
VAR deduction_faded_sc4_choir_meeting = false
VAR sc4_ringer_meeting_moot = false
VAR sc4_ringer_fund_moot = false
VAR sc4_ringer_cup_moot = false

=== function se_influence(delta, reason) ===
// Fallback only: the real binding does the work.
~ return 0

=== start ===
{ deduction_closed:
    -> after_close
}
Pip Arden: Oh! You're the one HaX sent. I've got the bells tonight, all on my own, and the verger's keys on the hook.
Pip Arden: Ask me what you like. I only tell what I saw, mind. Mr Oakes says guessing is how the Chapter goes wrong.
-> hub.topics

=== hub ===
{ deduction_closed:
    -> after_close
}
{ sc4_ringer_wary:
    Pip Arden: Yes? I've got a bell to mind.
- else:
    Pip Arden: Hello again. Quick, before the clock strikes.
}
-> topics

= topics
+ {not se_intel_sc4_treasurer_key} [Who signed for the crypt key?] -> ask_key
+ {not se_intel_sc4_verger_meeting and not sc4_ringer_meeting_moot} [Who sat in the closed meeting?] -> ask_meeting
+ {not se_intel_sc4_scholar_fund and not sc4_ringer_fund_moot} [Who is paid from the vigil fund?] -> ask_fund
+ {sc4_chalice_smudged and not se_intel_sc4_choir_meeting and not sc4_ringer_cup_moot} [Who drank from the chalice?] -> ask_cup
+ [What did you hear in the vestry?] -> ask_vestry
+ {not sc4_ringer_kind_given} [You've kept every bell tonight on your own. Thank you.] -> kind_word
+ [Leave it there.] -> leave

=== ask_key ===
{ sc4_ringer_wary:
    -> wary_key
}
Pip Arden: I rang Mr Hale down to the crypt door at twenty to eleven. I saw him go through with the key. #grant_fact:sc4_treasurer_key
Pip Arden: Miss Crane was in the choir loft when I came up. Mr Oakes never takes that key; he says it gives him the shivers.
Pip Arden: Dr Vale only asked me where the crypt was. Nothing more.
-> charge

=== ask_meeting ===
{ sc4_ringer_wary:
    -> wary_meeting
}
{ not deduction_faded_sc4_verger_meeting:
    Pip Arden: I carried Mr Oakes's minute book into the closed meeting. I saw him at the table with his pen. #grant_fact:sc4_verger_meeting
    Pip Arden: The door shut on me before I saw the rest. I heard Miss Crane's voice and Mr Hale's laugh, but I didn't see them.
    Pip Arden: Dr Vale isn't of the inner circle, I think. I didn't see her go in.
- else:
    ~ sc4_ringer_meeting_moot = true
    Pip Arden: Mr Oakes's minute book? I carried something in. Someone's asked me not to say what. Ask the minutes.
}
-> charge

=== ask_fund ===
{ sc4_ringer_wary:
    -> wary_fund
}
{ not deduction_faded_sc4_scholar_fund:
    Pip Arden: I pay Dr Vale's grant at the tower door each quarter-day, in an envelope from the vigil fund. #grant_fact:sc4_scholar_fund
    Pip Arden: Mr Hale pays himself, I never see how. Miss Crane's stipend goes through him too.
    Pip Arden: Mr Oakes says he wouldn't take a penny from it.
- else:
    ~ sc4_ringer_fund_moot = true
    Pip Arden: The scholar's grant? It's in the ledger, if the ledger's still there.
}
-> charge

=== ask_cup ===
{ sc4_ringer_wary:
    -> wary_cup
}
{ not deduction_faded_sc4_choir_meeting:
    Pip Arden: I set the chalice out for the closed meeting, and Miss Crane drank first, as the senior member there. #grant_fact:sc4_choir_meeting
    Pip Arden: Mr Hale and Mr Oakes never touched it. Dr Vale wasn't there to.
- else:
    ~ sc4_ringer_cup_moot = true
    Pip Arden: The chalice? Someone's polished it. Whoever drank, the silver doesn't remember now.
}
-> charge

=== ask_vestry ===
Pip Arden: I heard paper tearing, and the grate door clang. And footsteps I couldn't place.
Pip Arden: I couldn't say whose. I'd only be guessing.
-> charge

=== wary_key ===
Narrator: Pip has gone quiet. Her hand tightens on the bell rope.
Pip Arden: I've said enough. Please don't ask me again.
+ [I need to know now, Pip.] -> press_key
+ [Leave it.] -> hub.topics

=== wary_meeting ===
Narrator: Pip has gone quiet. Her hand tightens on the bell rope.
Pip Arden: I've said enough. Please don't ask me again.
+ [I need to know now, Pip.] -> press_meeting
+ [Leave it.] -> hub.topics

=== wary_fund ===
Narrator: Pip has gone quiet. Her hand tightens on the bell rope.
Pip Arden: I've said enough. Please don't ask me again.
+ [I need to know now, Pip.] -> press_fund
+ [Leave it.] -> hub.topics

=== wary_cup ===
Narrator: Pip has gone quiet. Her hand tightens on the bell rope.
Pip Arden: I've said enough. Please don't ask me again.
+ [I need to know now, Pip.] -> press_cup
+ [Leave it.] -> hub.topics

=== press_key ===
Narrator: Pip looks at the stairs, then back at you.
Pip Arden: Mr Hale. I rang him down to the crypt door at twenty to eleven, and he went through with the key. #grant_fact:sc4_treasurer_key
Pip Arden: There. I said it. #report:pressed
Pip Arden: I'll have to tell someone you asked. I'm sorry.
-> hub.topics

=== press_meeting ===
Narrator: Pip looks at the stairs, then back at you.
{ not deduction_faded_sc4_verger_meeting:
    Pip Arden: Mr Oakes was at the table with his pen. I carried his minute book in myself. #grant_fact:sc4_verger_meeting
- else:
    ~ sc4_ringer_meeting_moot = true
    Pip Arden: Mr Oakes's minute book? I carried something in. Ask the minutes.
}
Pip Arden: There. I said it. #report:pressed
Pip Arden: I'll have to tell someone you asked. I'm sorry.
-> hub.topics

=== press_fund ===
Narrator: Pip looks at the stairs, then back at you.
{ not deduction_faded_sc4_scholar_fund:
    Pip Arden: Dr Vale's grant comes from the vigil fund. I pay it at the tower door each quarter-day. #grant_fact:sc4_scholar_fund
- else:
    ~ sc4_ringer_fund_moot = true
    Pip Arden: The scholar's grant? It's in the ledger, if the ledger's still there.
}
Pip Arden: There. I said it. #report:pressed
Pip Arden: I'll have to tell someone you asked. I'm sorry.
-> hub.topics

=== press_cup ===
Narrator: Pip looks at the stairs, then back at you.
{ not deduction_faded_sc4_choir_meeting:
    Pip Arden: Miss Crane drank first from the chalice. I set it out for the closed meeting. #grant_fact:sc4_choir_meeting
- else:
    ~ sc4_ringer_cup_moot = true
    Pip Arden: The chalice? Someone's polished it. The silver doesn't remember now.
}
Pip Arden: There. I said it. #report:pressed
Pip Arden: I'll have to tell someone you asked. I'm sorry.
-> hub.topics

=== charge ===
~ temp was_wary = sc4_ringer_wary
~ sc4_ringer_questions += 1
~ se_influence(-15, "pressed")
{ sc4_ringer_wary and not was_wary:
    Narrator: Pip winds the bell rope round her wrist, tighter.
}
-> hub.topics

=== kind_word ===
~ sc4_ringer_kind_given = true
~ se_influence(20, "kind_word")
~ sc4_ringer_thanked = true
Pip Arden: Oh. Nobody's said that all night. Thank you. #set_global:sc4_ringer_thanked:true
{ sc4_ringer_thanked:
    Pip Arden: Here, take the verger's ring. It opens the vestry and the library. Mr Oakes won't mind, I hope. #give_item:key
}
Pip Arden: Bring it back before he's done with the hours. I'd be for it, otherwise.
-> hub.topics

=== leave ===
Pip Arden: Right. I'll be up here, watching the clock. #exit_conversation
-> hub.topics

=== after_close ===
Pip Arden: The vigil's gone down. I'm putting the ropes away.
+ [Goodnight, Pip.]
    Pip Arden: Goodnight. Mind the crypt stair. #exit_conversation
    -> after_close
