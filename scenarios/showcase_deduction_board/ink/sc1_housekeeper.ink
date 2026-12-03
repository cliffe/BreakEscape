// SC1 "The Last Course": Mrs Ashdown, the housekeeper (witness). Structure per SC1_CASE_SHEET.md
// section 11.1 (fixture B's witness shape). Three clue topics, each naming all four guests once:
// one granting line, the others neutral. The answer comes first, then the cost: the first question
// is free, each later one costs 15 (charge), so she turns wary only after the third answer. The
// kind word gives +15 once and hands over the library desk key inside { sc1_ashdown_thanked: }.
// Every granted line is true whatever her motive, and each is followed by more lines before the hub.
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
Mrs Ashdown: You're the one who did the locks. Good. Nobody has left the house since Sir Aubrey fell.
Mrs Ashdown: Mr Thorne and Miss Pellow are in here with me. Cook's in her kitchen, and Dr Lark has taken the library.
Mrs Ashdown: Ask what you must. I'll answer plainly, and I won't guess. Guessing is how rumours start.
-> hub.topics

=== hub ===
{ sc1_housekeeper_wary:
    Mrs Ashdown: I've said what I saw. I'd rather not go over the family's business again.
- else:
    Mrs Ashdown: Yes? I'm still here. Somebody has to be.
}
-> topics

= topics
+ {not se_intel_sc1_niece_at_nine} [Who was upstairs before nine?] -> ask_upstairs
+ {not se_intel_sc1_cook_door} [Who has the study code?] -> ask_code
+ {not se_intel_sc1_niece_gain} [Who stands to gain?] -> ask_gain
+ {not sc1_housekeeper_kind_given} [Thank you for keeping this house going all night.] -> kind_word
+ [Leave it there.] -> leave

=== ask_upstairs ===
{ sc1_housekeeper_wary:
    -> wary
}
Mrs Ashdown: I saw Miss Pellow on the stairs to the study corridor, just before nine. #grant_fact:sc1_niece_at_nine
Mrs Ashdown: Mr Thorne was at the sideboard when the soup was cleared, but that was earlier. Cook took a coffee tray out the back.
Mrs Ashdown: Dr Lark stepped out for air. Where to, I couldn't say.
Mrs Ashdown: And someone else crossed the landing after Miss Pellow. I heard the boards. I didn't see who.
-> charge

=== ask_code ===
{ sc1_housekeeper_wary:
    -> wary
}
Mrs Ashdown: Cook has a code for the study door, for the deliveries. #grant_fact:sc1_cook_door
Mrs Ashdown: Mr Thorne came up from London on Friday, Miss Pellow on Tuesday. Dr Lark only comes when he's sent for.
Mrs Ashdown: Who else holds a code, I couldn't swear to. The full list is on the keypad's panel, inside the study.
-> charge

=== ask_gain ===
{ sc1_housekeeper_wary:
    -> wary
}
Mrs Ashdown: I witnessed the will myself. The house and the estate go to Miss Pellow. #grant_fact:sc1_niece_gain
Mrs Ashdown: Mr Thorne's business with Sir Aubrey is in papers I never saw. Sir Aubrey spoke kindly of Cook and Dr Lark.
{ sc1_housekeeper_kind_given:
    Mrs Ashdown: The will is in the library desk. You have my key. Lock the drawer again after.
- else:
    Mrs Ashdown: The will is in the library desk. I keep that key, and I don't hand it to just anyone.
}
-> charge

=== wary ===
Narrator: Mrs Ashdown folds her hands and looks at the clock.
Mrs Ashdown: I've answered enough about the family for one night. I'd thank you to let it rest.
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
Mrs Ashdown: Well. Thank you. Nobody else has thought to say so. #set_global:sc1_ashdown_thanked:true
{ sc1_ashdown_thanked:
    Mrs Ashdown: Here, the library desk key. Sir Aubrey's will is in that drawer, and someone sensible ought to read it. #give_item:key
}
Mrs Ashdown: It opens every small lock in the library. Bring it back when you're done. I count my keys.
Mrs Ashdown: And Sir Aubrey left a last letter in the study. Do read it. He'd want someone to.
-> hub.topics

=== leave ===
Mrs Ashdown: I'll be here. Someone has to keep the tea coming. #exit_conversation
-> hub.topics
