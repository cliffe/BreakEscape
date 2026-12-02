// Fixture D, "Night train" (deduction plan §9.4): Nadia Rahman, the guard, on the player's phone.
// No clues. She tells the player where the train is (d_stop_1..4), what a stop costs (fair warning
// before a stop is brought forward), that a knockout counts as a call (from the start, KD-R2-4), and,
// after the last stop, that the call on the case board in carriage 5 is final. Phone lines take no speaker prefix (25-word cap).
// The case closes through the board's final call (verdicts.when "final"); its confirm text is the
// case's strings.finalConfirm, and "Go back" is the "Not yet". No #verdict_close here.
VAR d_stop_1 = false
VAR d_stop_2 = false
VAR d_stop_3 = false
VAR d_stop_4 = false

=== start ===
Nadia here, in the guard's van at the back. Message me if you need to know about the doors.
-> hub.menu

=== hub ===
Still here. What do you need?
-> menu

= menu
+ [When's the next stop?] -> next_stop
+ [What happens at a stop?] -> at_stop
+ [Thanks, Nadia.] -> leave

=== next_stop ===
{
- d_stop_4:
    That was the last stop before the coast. Carriage five's open, and the case board with it.
    Make your call only when you're sure. Knocking someone out counts as a call too. There's no second go.
- d_stop_3:
    One more stop, then carriage five opens.
- d_stop_2:
    Two more stops. Carriage four's open now.
- d_stop_1:
    Three more stops. Carriage three opens at the next one.
- else:
    Four stops before the coast. Wait by a carriage's far door if you want the next stop sooner.
    And knocking a passenger out counts as your call on them. Choose carefully.
}
-> hub.menu

=== at_stop ===
The doors open, people get on and off, and the next carriage unlocks.
Anything you haven't picked up or asked about may leave the train with them.
And knocking a passenger out counts as your call on them, at any stop.
-> hub.menu

=== leave ===
I'll be in the van if you need me. #exit_conversation
-> hub.menu
