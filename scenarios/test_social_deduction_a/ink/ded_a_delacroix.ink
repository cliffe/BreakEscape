// Fixture A, "Open evening" (deduction plan §9.2, §7.1, §7.4): Luc Delacroix, antiquarian bookseller.
// A suspect. His own words grant nothing (his shop's forum post is a separate route, and its shared
// handle proves nothing alone, S16). Tone parity: one warm line (start), one guarded line (small
// talk), the same shape and register as the other four guests. The accusation reaction has both arms
// in his voice. Resting point: hub.topics, re-entered through `hub`.
// His favour (§7.3, KA-R2-3) has the same shape as Marsh's, so asking one does not track guilt: the
// ask is gated on one of his cells (`se_intel_a_delacroix_pass`, from the badge log) and names the
// reward; the hand-over needs the catalogue (`has_delacroix_catalogue`) and carries #deduction_favour;
// both choices read deduction_closed. The tip is the favour's reward fact, granted by the data: a true
// point about the sanctum, ahead of the player and about no guest (KA-R3-2).
VAR deduction_verdict_ded_a_delacroix = ""
VAR deduction_outcome_ded_a_delacroix = ""
VAR deduction_decidable_ded_a_delacroix = false
VAR se_intel_a_delacroix_pass = false
VAR deduction_favour_ded_a_delacroix = false
VAR has_delacroix_catalogue = false
VAR delacroix_asked = false
VAR delacroix_catalogue_given = false
VAR deduction_closed = false

=== start ===
Luc Delacroix: Good evening. You have the look of someone who reads the footnotes. Come, the light is better over here.
-> hub.topics

=== hub ===
{ deduction_verdict_ded_a_delacroix != "":
    Luc Delacroix: There is nothing more to say, you and I. Not even in the footnotes.
- else:
    Luc Delacroix: Ah, the footnote reader returns. Good.
}
-> topics

= topics
+ {deduction_verdict_ded_a_delacroix == ""} [How are you finding the evening?] -> small_talk
+ {se_intel_a_delacroix_pass and not deduction_favour_ded_a_delacroix and not delacroix_asked and not deduction_closed} [Do you need anything?] -> ask_favour
+ {delacroix_asked and not delacroix_catalogue_given and not deduction_favour_ded_a_delacroix and has_delacroix_catalogue and not deduction_closed} [Give Delacroix his catalogue] -> favour_done
+ {deduction_verdict_ded_a_delacroix == ""} [Ever sold anything strange?] -> strange_sale
+ {deduction_verdict_ded_a_delacroix == ""} [Accuse Delacroix. There is no taking this back.] -> accuse
+ [Leave it there.] -> leave

=== small_talk ===
Luc Delacroix: Charming. In Paris they would have served the cheese first. But the books, the books are worth the crossing.
Luc Delacroix: Forgive me if I don't shake hands. Old paper, old dust, and I am a terrible coward about colds.
-> hub.topics

=== strange_sale ===
Luc Delacroix: Once, a sermon nobody could read aloud. I sold it three times. It came back three times, in new paper, with no return address.
+ [What did you do?]
    Luc Delacroix: Gave it to a museum. They write every Christmas, very politely, asking if I'd like it back.
    -> hub.topics
+ [I'd have burned it.]
    Luc Delacroix: A bookseller never burns a book. Besides, I suspect it would not have let me.
    -> hub.topics

=== ask_favour ===
~ delacroix_asked = true
{ has_delacroix_catalogue:
    Luc Delacroix: Ah, my catalogue, c'est ça! I left it on the hat shelf in the cloakroom, between two umbrellas.
    Luc Delacroix: Hand it over and I'll tell you a secret about the sanctum. Small, but true. A bookseller always settles his account.
- else:
    Luc Delacroix: Would you? My sale catalogue is on the hat shelf in the cloakroom, and the attendant has fled.
    Luc Delacroix: Bring it, and I'll tell you a secret about the sanctum. Small, but true. A bookseller always settles his account.
}
-> hub.topics

=== favour_done ===
Narrator: You hand the catalogue over. #deduction_favour
~ delacroix_catalogue_given = true
Luc Delacroix: Merci. Here is your secret: nobody comes back out of the sanctum to ask questions. Settle every account before you go in.
-> hub.topics

=== accuse ===
{ not deduction_decidable_ded_a_delacroix:
    Narrator: You've still got blanks on Delacroix. Name him anyway?
- else:
    Narrator: Once it's said, it stays said.
}
+ [Not yet.] -> hub.topics
+ [Name him. This can't be undone.] -> accuse_go

=== accuse_go ===
Narrator: You tell Delacroix what you've found. #verdict:accuse
-> accused

=== accused ===
{
- deduction_outcome_ded_a_delacroix == "right_guilty":
    Luc Delacroix: So. You read every page, even the dull ones. I respect that more than you know.
- deduction_outcome_ded_a_delacroix == "wrong_guilty":
    Luc Delacroix: In my trade, a good name is the only stock that matters. You have just burned mine. You've got it wrong.
}
Luc Delacroix: We're done here. #exit_conversation
-> hub.topics

=== leave ===
Luc Delacroix: Enjoy the evening. And if you find a good cheese, you know where I am. #exit_conversation
-> hub.topics
