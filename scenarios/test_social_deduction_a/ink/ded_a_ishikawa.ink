// Fixture A, "Open evening" (deduction plan §9.2, §7.1, §7.4): Yuki Ishikawa, graduate student.
// A suspect. Her own words grant nothing. Tone parity: one warm line (start), one guarded line
// (small talk), the same shape and register as the other four guests. The accusation reaction has
// both arms in her voice. Resting point: hub.topics, re-entered through `hub`.
VAR deduction_verdict_ded_a_ishikawa = ""
VAR deduction_outcome_ded_a_ishikawa = ""
VAR deduction_decidable_ded_a_ishikawa = false

=== start ===
Yuki Ishikawa: Hi! Sorry, I've been talking to the portraits. They're better listeners than my supervisor. Is this your first open evening too?
-> hub.topics

=== hub ===
{ deduction_verdict_ded_a_ishikawa != "":
    Yuki Ishikawa: I'm going back to the portraits. At least they don't look at me like that.
- else:
    Yuki Ishikawa: You're back! The portraits were starting to judge me.
}
-> topics

= topics
+ {deduction_verdict_ded_a_ishikawa == ""} [How are you finding the evening?] -> small_talk
+ {deduction_verdict_ded_a_ishikawa == ""} [What's your thesis about?] -> thesis
+ {deduction_verdict_ded_a_ishikawa == ""} [Accuse Ishikawa. There is no taking this back.] -> accuse
+ [Leave it there.] -> leave

=== small_talk ===
Yuki Ishikawa: Amazing. Three hundred years of bookbinding in one building, and free wine. My thesis has never been so close.
Yuki Ishikawa: Sorry, I keep checking the time. I lose whole evenings to old books, and the last bus home leaves early.
-> hub.topics

=== thesis ===
Yuki Ishikawa: Books that were sewn shut on purpose. Mostly prayer books. A few were praying to something I can't find in any index.
-> hub.topics

=== accuse ===
{ not deduction_decidable_ded_a_ishikawa:
    Narrator: You've still got blanks on Ishikawa. Name her anyway?
- else:
    Narrator: Once it's said, it stays said.
}
+ [Not yet.] -> hub.topics
+ [Name her. This can't be undone.] -> accuse_go

=== accuse_go ===
Narrator: You tell Ishikawa what you've found. #verdict:accuse
-> accused

=== accused ===
{
- deduction_outcome_ded_a_ishikawa == "right_guilty":
    Yuki Ishikawa: Oh. You checked everything, didn't you? I'd have marked your method as sound.
- deduction_outcome_ded_a_ishikawa == "wrong_guilty":
    Yuki Ishikawa: My supervisor will hear about this before she ever reads my thesis. You've got it wrong.
}
Yuki Ishikawa: We're done here. #exit_conversation
-> hub.topics

=== leave ===
Yuki Ishikawa: Enjoy the evening. If you see my supervisor, I was never here. #exit_conversation
-> hub.topics
