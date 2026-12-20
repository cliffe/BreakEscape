INCLUDE m10_carryover_vars.ink
// m10 Full Disclosure: Dr Adrian Tesseract as a phone contact (PX R4 m20).
// UK English. Phone NPC tesseract_phone. He only sends the one timed text when the player enters
// the blast tunnel (scenario.json.erb); there is no call. Home knot `start` is silent.

=== start ===
+ [(Put the phone away.)]
    #exit_conversation #close_phone
    -> start
