// Fixture A, "Open evening" (deduction plan §9.2, §7.1, §7.3, §7.4): Imogen Marsh, assistant librarian.
// A suspect. Her own words grant nothing. Her favour (§7.3): the ask is gated on her pass cell
// (`se_intel_a_marsh_pass`, from the badge log, the same trigger and moment as Delacroix's ask, KA-R3-1)
// and names the reward; the hand-over needs the phone
// (`has_marsh_phone`) and carries #deduction_favour. The ink stays neutral about what the favour did:
// the cost and the debrief line come from the case data. The tip she gives is the favour's reward
// fact, granted by the data, not by this ink. Tone parity: one warm line (start), one guarded line
// (small talk), the same shape and register as the other four guests. Resting point: hub.topics.
// Delacroix asks a favour of the same shape, so asking one does not track the truth (KA-R2-3).
// Both favour choices read deduction_closed: after the close the favour is withdrawn (KA-R2-5).
VAR deduction_verdict_ded_a_marsh = ""
VAR deduction_outcome_ded_a_marsh = ""
VAR deduction_decidable_ded_a_marsh = false
VAR se_intel_a_marsh_pass = false
VAR deduction_favour_ded_a_marsh = false
VAR has_marsh_phone = false
VAR marsh_asked = false
VAR marsh_phone_given = false
VAR deduction_closed = false

=== start ===
Imogen Marsh: Oh, hello! Are you a member? No? Good, members never ask me anything except where the toilets are.
-> hub.topics

=== hub ===
{ deduction_verdict_ded_a_marsh != "":
    Imogen Marsh: The toilets are second left. That's all the help you'll get from me now.
- else:
    Imogen Marsh: Hello again. Still no idea where the toilets are, I hope?
}
-> topics

= topics
+ {deduction_verdict_ded_a_marsh == ""} [How are you finding the evening?] -> small_talk
+ {se_intel_a_marsh_pass and not deduction_favour_ded_a_marsh and not marsh_asked and not deduction_closed} [Do you need anything?] -> ask_favour
+ {marsh_asked and not marsh_phone_given and not deduction_favour_ded_a_marsh and has_marsh_phone and not deduction_closed} [Give Marsh her phone] -> favour_done
+ {deduction_verdict_ded_a_marsh == ""} [What's the oddest thing in the library?] -> oddest
+ {deduction_verdict_ded_a_marsh == ""} [Accuse Marsh. There is no taking this back.] -> accuse
+ [Leave it there.] -> leave

=== small_talk ===
Imogen Marsh: Lovely. I catalogued half these books, and tonight people are finally looking at them. Mostly the wrong half, but still.
Imogen Marsh: The shelf marks are a sore point. I've changed the same one four times tonight and I'm not proud.
-> hub.topics

=== oddest ===
Imogen Marsh: A shelf mark with no shelf. The catalogue swears it's on the second floor. I've walked the second floor twice. There isn't one.
-> hub.topics

=== ask_favour ===
~ marsh_asked = true
{ has_marsh_phone:
    Imogen Marsh: Oh, bless you, that's my phone! It was on a hook in the cloakroom, and I'd have lost a week looking for it.
    Imogen Marsh: Hand it over and I'll tell you a secret about the sanctum. Small, but true. I do keep my lists.
- else:
    Imogen Marsh: Would you? My phone's on a hook in the cloakroom, and the attendant has gone home. I'd have lost a week looking.
    Imogen Marsh: Fetch it and I'll tell you a secret about the sanctum. Small, but true. I do keep my lists.
}
-> hub.topics

=== favour_done ===
Narrator: You hand the phone over. #deduction_favour
~ marsh_phone_given = true
Imogen Marsh: Saved my evening. Here's your secret, filed under oddities: that sanctum door takes no key. It opens by arrangement, or not at all.
-> hub.topics

=== accuse ===
{ not deduction_decidable_ded_a_marsh:
    Narrator: You've still got blanks on Marsh. Name her anyway?
- else:
    Narrator: Once it's said, it stays said.
}
+ [Not yet.] -> hub.topics
+ [Name her. This can't be undone.] -> accuse_go

=== accuse_go ===
Narrator: You tell Marsh what you've found. #verdict:accuse
-> accused

=== accused ===
{
- deduction_outcome_ded_a_marsh == "right_guilty":
    Imogen Marsh: Oh. You actually counted. Fair enough, I'd have done the same.
- deduction_outcome_ded_a_marsh == "wrong_guilty":
    Imogen Marsh: I fetch their books and find their coats, and now I'm the story they'll tell at the bar. You've got it wrong.
}
Imogen Marsh: We're done here. #exit_conversation
-> hub.topics

=== leave ===
Imogen Marsh: Enjoy the evening. Toilets are second left, before you ask. #exit_conversation
-> hub.topics
