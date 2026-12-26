// T5 tide events, slice 7: the barman. His bark carries the warning; this talk repeats it so a reload loses nothing.
VAR tg_guest_warned = false
VAR tg_guest_safe = false
VAR tg_guest_carried = false

=== start ===
{
- tg_guest_safe:
    Barman: You found Mrs Penrose? Good. She's warming up by the fire.
- tg_guest_carried:
    Barman: Poor woman. I should have gone out after her myself.
- tg_guest_warned:
    Barman: Mrs Penrose went out for air an hour ago. She'll be on the quay, I'd think.
    Barman: Would you have a look? I can't leave the bar.
- else:
    Barman: Quiet night so far.
}
-> END
