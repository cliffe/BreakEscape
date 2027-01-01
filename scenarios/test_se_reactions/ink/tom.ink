VAR sr_hana_missed = false
VAR sr_dana_landed = false
VAR sr_eli_landed = false
VAR sr_fay_landed = false
VAR sr_gus_landed = false
VAR sr_hana_landed = false
=== start ===
{sr_hana_missed:
    # speaker:npc
    Hana sent me a dodgy email she'd been sent. I'm keeping an eye out for more like it.
- else:
    # speaker:npc
    Tom, IT. No one's reported anything to me today.
}
{sr_dana_landed or sr_eli_landed or sr_fay_landed or sr_gus_landed or sr_hana_landed:
    # speaker:npc
    Mind you, someone's filled in a parking form that Facilities say they never sent.
}
-> END
