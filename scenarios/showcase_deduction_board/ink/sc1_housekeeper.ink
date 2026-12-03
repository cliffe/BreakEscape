// SC1 "The Last Course": Mrs Ashdown, the housekeeper (witness). STUB: placeholder lines, final structure,
// grants, tags and gates per SC1_CASE_SHEET.md section 11.1. The ink agent writes the real dialogue.
EXTERNAL se_influence(delta, reason)
VAR sc1_housekeeper_influence = 0
VAR sc1_housekeeper_questions = 0
VAR sc1_housekeeper_wary = false
VAR sc1_housekeeper_reported = false
VAR sc1_housekeeper_kind_given = false
VAR sc1_ashdown_thanked = false
VAR se_intel_sc1_niece_at_nine = false
VAR se_intel_sc1_cook_door = false
VAR se_intel_sc1_niece_gain = false

=== function se_influence(delta, reason) ===
// Fallback only: the real binding does the work.
~ return 0

=== start ===
Mrs Ashdown: Stub greeting. I have kept the guests in the dining room all night.
-> hub.topics

=== hub ===
{ sc1_housekeeper_wary:
    Mrs Ashdown: Stub cool re-entry line.
- else:
    Mrs Ashdown: Stub re-entry line.
}
-> topics

= topics
+ {not se_intel_sc1_niece_at_nine} [Who was upstairs before nine?] -> ask_upstairs
+ {not se_intel_sc1_cook_door} [Who has the study code?] -> ask_code
+ {not se_intel_sc1_niece_gain} [Who stands to gain?] -> ask_gain
+ {not sc1_housekeeper_kind_given} [Thank her for keeping the house going all night.] -> kind_word
+ [Leave it there.] -> leave

=== ask_upstairs ===
{ sc1_housekeeper_wary:
    -> wary
}
Mrs Ashdown: Stub. I saw Miss Pellow on the stairs to the study corridor just before nine. #grant_fact:sc1_niece_at_nine
Mrs Ashdown: Stub. Mr Thorne was at the sideboard when the soup was cleared. Cook took a coffee tray out the back. Dr Lark went out for air.
-> charge

=== ask_code ===
{ sc1_housekeeper_wary:
    -> wary
}
Mrs Ashdown: Stub. Cook has a code for the study door, for deliveries. #grant_fact:sc1_cook_door
Mrs Ashdown: Stub. Mr Thorne came up on Friday, Miss Pellow on Tuesday, Dr Lark only when sent for. The full list is on the keypad's panel inside the study.
-> charge

=== ask_gain ===
{ sc1_housekeeper_wary:
    -> wary
}
Mrs Ashdown: Stub. I witnessed the will. The house goes to Miss Pellow. #grant_fact:sc1_niece_gain
Mrs Ashdown: Stub. I know nothing of Mr Thorne's papers. Sir Aubrey spoke well of Cook and the doctor.
Mrs Ashdown: Stub. I keep the library desk key, and I do not hand it to just anyone.
-> charge

=== wary ===
Narrator: Mrs Ashdown has gone stiff.
Mrs Ashdown: Stub refusal. I would rather not say more just now.
-> hub.topics

=== charge ===
~ temp was_wary = sc1_housekeeper_wary
~ sc1_housekeeper_questions += 1
{ sc1_housekeeper_questions > 1:
    ~ se_influence(-15, "pressed")
}
{ sc1_housekeeper_wary and not was_wary:
    Narrator: Mrs Ashdown straightens a napkin that was already straight.
}
-> hub.topics

=== kind_word ===
~ sc1_housekeeper_kind_given = true
~ se_influence(15, "kind_word")
~ sc1_ashdown_thanked = true
Mrs Ashdown: Stub. Thank you. Nobody else has said so. #set_global:sc1_ashdown_thanked:true
{ sc1_ashdown_thanked:
    Mrs Ashdown: Stub. Take the library desk key, for the will. #give_item:key
}
Mrs Ashdown: Stub. Mind you put it back.
-> hub.topics

=== leave ===
Mrs Ashdown: Stub goodbye. #exit_conversation
-> hub.topics
