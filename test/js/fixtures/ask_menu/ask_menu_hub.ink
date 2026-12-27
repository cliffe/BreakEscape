// Fixture for test/js/ask-menu-never-empty.test.mjs: a suspect's hub with the four topic-clue choices
// (ENGINE_PLAN_B.md 5.1). The `#ask_about` body never runs: the engine takes the click.
VAR tc_mark_s1 = false

=== start ===
Evening.
-> hub

=== hub ===
+ [Ask about... #kind:ask #ask_about] -> hub
+ [Your errand #kind:help] -> errand
+ [About the mark you found #kind:show #needs:tc_mark_s1] -> mark_talk
+ [Goodbye #kind:leave #exit_conversation] -> END

=== errand ===
Bring me the lamp from the store.
-> hub

=== mark_talk ===
You found that? Fine.
-> hub
