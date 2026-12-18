// Test fixture: a guard who challenges on sight. A few lines, then an exit.

VAR told_off = false

=== start ===
Pat Doyle: Hold on, this is staff only. What are you doing in here?
-> hub

=== challenge ===
Pat Doyle: You again. This is staff only. What are you doing in here?
-> hub

=== hub ===
+ [Just looking around.]
    Pat Doyle: Looking around. In a staff corridor.
    Pat Doyle: Visitors sign in at the front desk. Did you sign in?
    -> hub
+ [I got lost.]
    Pat Doyle: Lost. Right.
    Pat Doyle: The exit is behind you. Off you go.
    -> hub
+ [Okay, okay. I'm leaving now.]
    Pat Doyle: Good. Go on, out you go. #exit_conversation
    -> hub
