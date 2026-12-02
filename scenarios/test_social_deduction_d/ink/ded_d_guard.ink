// Stub (P10-K-D data): knots, choices, conditions and tags only. The ink packet writes the story.
VAR d_stop_1 = false
VAR d_stop_2 = false
VAR d_stop_3 = false
VAR d_stop_4 = false

=== start ===
-> hub

=== hub ===
+ [When's the next stop?] -> next_stop
+ [Thanks.] -> leave

=== next_stop ===
{
- d_stop_4:
    That was the last stop before the coast. Carriage five's open.
- d_stop_3:
    One more stop, then carriage five opens.
- d_stop_2:
    Two more stops. Carriage four's open now.
- d_stop_1:
    Three more stops. Carriage three opens at the next one.
- else:
    Four stops before the coast. Wait by a door if you want the next one sooner.
}
-> hub

=== leave ===
I'll ring if anything changes. #exit_conversation
-> hub
