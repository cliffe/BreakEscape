INCLUDE m10_carryover_vars.ink
// m10 Full Disclosure: Dr Abena Asante, the server hall (group C). South London.
// NPC id asante (currentKnot hall). C7 (MC §4): optional information.
// On server_hall_warned (Wendell's call) she won't talk.

VAR asan_quiet = false     // skip the re-entry line once after an exit
VAR asan_seen = false      // the opener has played
VAR asan_wrote = false     // she has said she wrote it
VAR asan_unpatched = false  // educational R1 E-m4: the unpatchable controllers answered
VAR asan_shown = false     // she has shown the schedule

=== start ===
-> hall

=== hall ===
{server_hall_warned:
    -> warned
}
{asan_quiet:
    ~ asan_quiet = false
    -> hall_menu
}
{asan_seen:
    Dr Abena Asante: {&Still here? Ask, then.|I've got a release to babysit. What is it?}
    -> hall_menu
}
~ asan_seen = true
Dr Abena Asante: Your face is on the wall in our security office. Don't touch my console and we'll get on.
-> hall_menu

=== hall_menu ===
// Alignment R9-m3: a reopen enters here, so Wendell's warning is tested again.
{server_hall_warned:
    -> warned
}
+ {not asan_wrote} [Who built this release?]
    ~ asan_wrote = true
    Dr Abena Asante: I wrote it. I'd write it again.
    Dr Abena Asante: Every vendor patches in a week, because they have to. You lot have been asking nicely for thirty years.
    -> hall_menu
// Educational R1 E-m4: her week-long patch claim gets an answer where she makes it.
// Teaching R2-n1: answered as soon as she makes the claim.
+ {asan_wrote and not asan_unpatched} [Some of those controllers will never get a patch.]
    ~ asan_unpatched = true
    Dr Abena Asante: Then they should never have been on a network. That isn't the utility's fault, I know. #delivery: a pause before the last sentence
    -> hall_menu
+ {not asan_shown} [Show me the schedule.]
    ~ asante_outcome = "talked"
    ~ asan_shown = true
    Dr Abena Asante: You'll read it anyway. Seattle goes first. Hospital systems before anything else.
    Dr Abena Asante: I don't hide my work. It's meant to be read.
    -> hall_menu
+ {(casualty_sheet_read or imran_sheet_explained) and not asante_confirmed_sheet} [A.A. in the margin of his casualty sheet. That's you.]
    ~ asante_confirmed_sheet = true
    ~ asante_outcome = "talked"
    Dr Abena Asante: I corrected his sums. He thanked me. He signed the old number anyway. #delivery: a pause before the last sentence
    -> hall_menu
+ [That's all.]
    Dr Abena Asante: Good. Mind the cables on your way out.
    ~ asan_quiet = true
    #exit_conversation
    -> hall

// Wendell's call went through the switchboard: she won't talk.
=== warned ===
{asan_quiet:
    ~ asan_quiet = false
- else:
    Dr Abena Asante: Wendell rang round. My shift's gone home, and I've nothing to say to you.
}
// Blind playtest m10 part 2: the corrected model she left on the bench terminal earns one answer, even after Wendell's call.
+ {margin_note_read and not asante_confirmed_sheet} [You left your corrected figures on the bench terminal.]
    ~ asante_confirmed_sheet = true
    ~ asan_quiet = true
    Dr Abena Asante: Then you've read them. He thanked me and signed the old number anyway. That's all I'll say.
    -> warned
+ [Suit yourself.]
    Dr Abena Asante: I will.
    ~ asan_quiet = true
    #exit_conversation
    -> warned
