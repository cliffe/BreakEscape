// Fixture A, "Open evening" (deduction plan §9.2, §7.1, §7.4): Luc Delacroix, antiquarian bookseller.
// A suspect. His own words grant nothing (his shop's forum post is a separate route, and its shared
// handle proves nothing alone, S16). Tone parity: one warm line (start), one guarded line (small
// talk), the same shape and register as the other four guests. The accusation reaction has both arms
// in his voice. Resting point: hub.topics, re-entered through `hub`.
VAR deduction_verdict_ded_a_delacroix = ""
VAR deduction_outcome_ded_a_delacroix = ""
VAR deduction_decidable_ded_a_delacroix = false

=== start ===
Luc Delacroix: Good evening. You have the look of someone who reads the footnotes. Come, the light is better over here.
-> hub.topics

=== hub ===
{ deduction_verdict_ded_a_delacroix != "":
    Luc Delacroix: I think we've said all we're going to say tonight.
- else:
    Luc Delacroix: Ah, the footnote reader returns. Good.
}
-> topics

= topics
+ {deduction_verdict_ded_a_delacroix == ""} [How are you finding the evening?] -> small_talk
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

=== accuse ===
{ not deduction_decidable_ded_a_delacroix:
    Narrator: You've still got blanks on Delacroix. Name him anyway?
- else:
    Narrator: Once it's said, it stays said.
}
+ [Name him. This can't be undone.] -> accuse_go
+ [Not yet.] -> hub.topics

=== accuse_go ===
Narrator: You tell Delacroix what you've found. #verdict:accuse
-> accused

=== accused ===
{
- deduction_outcome_ded_a_delacroix == "right_guilty":
    Luc Delacroix: So. You read every page, even the dull ones. I respect that more than you know.
- deduction_outcome_ded_a_delacroix == "wrong_guilty":
    Luc Delacroix: Twenty years selling to these people, and this is how they'll remember my name. You've got it wrong.
}
Luc Delacroix: We're done here. #exit_conversation
-> hub.topics

=== leave ===
Luc Delacroix: Enjoy the evening. And if you find a good cheese, you know where I am. #exit_conversation
-> hub.topics
