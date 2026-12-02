// SC4 "The Vigil": Pip Arden, the bell-ringer (witness). Structure per SC4_CASE_SHEET.md section 11.1.
// Every knot, gate, grant and tag is as the sheet fixes it. Unasked prompts offer the safe choice first ("Leave it.").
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
Pip Arden: Oh! You're HaX's friend. Mind the ropes; they bite. I've got the bells tonight, all on my own.
Pip Arden: Mr Oakes's keys are on the hook there. Ask what you like. I'll tell you straight, and I won't guess.
-> hub.topics

=== hub ===
{ deduction_closed:
    -> after_close
}
{ sc4_ringer_wary:
    Pip Arden: Yes? Quickly. The rope's still swinging.
- else:
    Pip Arden: You're back. Quick, before the clock gets its breath.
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
Pip Arden: Mr Hale. I rang him down to the crypt door at twenty to eleven and watched him go through with the key. #grant_fact:sc4_treasurer_key
Pip Arden: Miss Crane was up in the choir loft when I came by.
Pip Arden: Mr Oakes never takes that key. He says the crypt gives him the shivers, and he's a verger.
Pip Arden: Dr Vale asked me where the crypt was, once. That's all.
-> charge

=== ask_meeting ===
{ sc4_ringer_wary:
    -> wary_meeting
}
{ not deduction_faded_sc4_verger_meeting:
    Pip Arden: I carried Mr Oakes's minute book in myself. He was at the table with his pen, ready to write it all down. #grant_fact:sc4_verger_meeting
    Pip Arden: Then the door shut on me. I heard Miss Crane's voice through it, and Mr Hale's laugh. I didn't see them.
    Pip Arden: Dr Vale wasn't with them on the stair. I never saw her go in.
- else:
    ~ sc4_ringer_meeting_moot = true
    Pip Arden: Mr Oakes's minute book? I carried something in. Someone's asked me, very nicely, not to say what.
    Pip Arden: Ask the minutes. If they're still there.
}
-> charge

=== ask_fund ===
{ sc4_ringer_wary:
    -> wary_fund
}
{ not deduction_faded_sc4_scholar_fund:
    Pip Arden: I pay Dr Vale's grant at the tower door every quarter-day. An envelope from the vigil fund. #grant_fact:sc4_scholar_fund
    Pip Arden: Mr Hale pays himself; I never see how. Miss Crane's stipend goes through him as well.
    Pip Arden: Mr Oakes says he wouldn't take a penny from that fund. Not one.
- else:
    ~ sc4_ringer_fund_moot = true
    Pip Arden: The scholar's grant? It's in the ledger. If the ledger's still there, after tonight.
}
-> charge

=== ask_cup ===
{ sc4_ringer_wary:
    -> wary_cup
}
{ not deduction_faded_sc4_choir_meeting:
    Pip Arden: I set the chalice out for the closed meeting. Miss Crane drank first, as the senior member there. #grant_fact:sc4_choir_meeting
    Pip Arden: Mr Hale and Mr Oakes never touched it. Dr Vale wasn't there to.
- else:
    ~ sc4_ringer_cup_moot = true
    Pip Arden: The chalice? Someone's polished it. Whoever drank, the silver doesn't remember now.
}
-> charge

=== ask_vestry ===
Pip Arden: Paper tearing. Then the grate door, clang, like a bell with a cold. Then footsteps on the flags.
Pip Arden: I couldn't place them, and I won't guess whose. Guessing is how the Chapter goes wrong, Mr Oakes says.
-> charge

=== wary_key ===
Narrator: Pip has gone quiet. She watches the rope, not you.
Pip Arden: I've said all I'm going to. Please. The bells need minding.
+ [Leave it.] -> hub.topics
+ [I need to know now, Pip.] -> press_key

=== wary_meeting ===
Narrator: Pip has gone quiet. She watches the rope, not you.
Pip Arden: I've said all I'm going to. Please. The bells need minding.
+ [Leave it.] -> hub.topics
+ [I need to know now, Pip.] -> press_meeting

=== wary_fund ===
Narrator: Pip has gone quiet. She watches the rope, not you.
Pip Arden: I've said all I'm going to. Please. The bells need minding.
+ [Leave it.] -> hub.topics
+ [I need to know now, Pip.] -> press_fund

=== wary_cup ===
Narrator: Pip has gone quiet. She watches the rope, not you.
Pip Arden: I've said all I'm going to. Please. The bells need minding.
+ [Leave it.] -> hub.topics
+ [I need to know now, Pip.] -> press_cup

=== press_key ===
Narrator: Pip looks at the stairs, as if someone might be standing on them.
Pip Arden: Mr Hale. I rang him down to the crypt door at twenty to eleven, and he went through with the key. #grant_fact:sc4_treasurer_key
Pip Arden: There. That's what I saw. #report:pressed
Pip Arden: I'll have to tell someone you pushed me. That's the rule up here. I'm sorry.
-> hub.topics

=== press_meeting ===
Narrator: Pip looks at the stairs, as if someone might be standing on them.
{ not deduction_faded_sc4_verger_meeting:
    Pip Arden: Mr Oakes was at the table with his pen. I carried his minute book in myself. #grant_fact:sc4_verger_meeting
- else:
    ~ sc4_ringer_meeting_moot = true
    Pip Arden: His minute book? I carried something in. I've been asked not to say what. Ask the minutes.
}
Pip Arden: There. That's what I saw. #report:pressed
Pip Arden: I'll have to tell someone you pushed me. That's the rule up here. I'm sorry.
-> hub.topics

=== press_fund ===
Narrator: Pip looks at the stairs, as if someone might be standing on them.
{ not deduction_faded_sc4_scholar_fund:
    Pip Arden: Dr Vale's grant comes from the vigil fund. I pay it at the tower door every quarter-day. #grant_fact:sc4_scholar_fund
- else:
    ~ sc4_ringer_fund_moot = true
    Pip Arden: The scholar's grant? It's in the ledger. If the ledger's still there, after tonight.
}
Pip Arden: There. That's what I saw. #report:pressed
Pip Arden: I'll have to tell someone you pushed me. That's the rule up here. I'm sorry.
-> hub.topics

=== press_cup ===
Narrator: Pip looks at the stairs, as if someone might be standing on them.
{ not deduction_faded_sc4_choir_meeting:
    Pip Arden: Miss Crane drank first from the chalice. I set it out for the closed meeting myself. #grant_fact:sc4_choir_meeting
- else:
    ~ sc4_ringer_cup_moot = true
    Pip Arden: The chalice? Someone's polished it. The silver doesn't remember now.
}
Pip Arden: There. That's what I saw. #report:pressed
Pip Arden: I'll have to tell someone you pushed me. That's the rule up here. I'm sorry.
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
Pip Arden: Oh. Nobody's said that all night. The bells certainly haven't. #set_global:sc4_ringer_thanked:true
{ sc4_ringer_thanked:
    Pip Arden: Here, take Mr Oakes's ring. Vestry and library. He leaves it on the hook while I ring the hours. #give_item:key
}
Pip Arden: Bring it back before he misses it. He counts his keys at midnight.
-> hub.topics

=== leave ===
Pip Arden: Right. I'll be up here with the clock. It's better company than it looks. #exit_conversation
-> hub.topics

=== after_close ===
Pip Arden: The vigil's gone down. I'm putting the ropes to bed.
+ [Goodnight, Pip.]
    Pip Arden: Goodnight. Mind the crypt stair; it counts you going down. #exit_conversation
    -> after_close
