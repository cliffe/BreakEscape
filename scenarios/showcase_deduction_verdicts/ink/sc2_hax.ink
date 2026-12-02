// SC2 "Lamplight": HaX, a phone contact (also the lantern's voice). Stub per SC2_CASE_SHEET.md section 11.3.
// No speaker prefix on a phone contact's own lines; each line at most 24 words. Lines are placeholders.
// - start: the timed briefing with the warnings (every call is final, vouching is a call, a knockout names a cultist).
// - hub.choices: "Nothing for now." first; the ring choice, the close and the forced close are gated on not deduction_closed.
// - ring_seen / close_check / found_out: warned, each with a reversible first choice; verdict tags on content lines.
// - after_close, lantern, lantern_choices: the end game; the cord, the seals and the last seal read the globals the triggers set.
VAR sc2_briefed = false
VAR sc2_ring_sighted = false
VAR sc2_found_out = false
VAR deduction_closed = false
VAR sc2_ring_choice = ""
VAR deduction_verdict_sc2_collector = ""
VAR deduction_decidable_sc2_archivist = false
VAR deduction_decidable_sc2_collector = false
VAR deduction_decidable_sc2_lecturer = false
VAR deduction_decidable_sc2_caretaker = false
VAR sc2_in_undercroft = false
VAR sc2_lifted = false
VAR sc2_vouched_lecturer = false
VAR sc2_inside_help = false
VAR sc2_cord_cut = false
VAR sc2_won = false
VAR sc2_lost = false
VAR sc2_rite = ""
VAR sc2_seals = 0
VAR sc2_seals_broken = 0

=== start ===
{ deduction_closed:
    -> after_close
}
{ start > 1:
    -> hub
}
the Society, the Undercroft and the lantern. The two profiles are on your case notes.
every call is final. Every wrong call, and every cultist missed, feeds the lantern.
vouching is a call too, and a cultist you vouch for walks in ahead of you. Knocking someone out names them a cultist.
Dunmore takes vouches, the members hear accusations, and I can act on something seen. Tell me when you're going down.
-> hub

=== hub ===
{ deduction_closed:
    -> after_close
}
-> choices

= choices
+ [Nothing for now.] -> hub_wait
+ {not deduction_closed} [Read me the board.] -> board
+ {not deduction_closed} [Where do I stand on each of them?] -> nudge
+ {sc2_ring_sighted and not deduction_closed and deduction_verdict_sc2_collector == "" and sc2_ring_choice == ""} [About that ring.] -> ring_seen
+ {not deduction_closed} [I'm going down.] -> close_check
+ {sc2_found_out and not deduction_closed} [They know. Get me down there.] -> found_out

=== hub_wait ===
stay sharp. #exit_conversation
-> hub

=== board ===
open your notes, I'll wait. #trigger_minigame:case-file\|mode=deduction
back to it, then.
-> hub

=== nudge ===
{deduction_decidable_sc2_archivist:
    Calloway can be settled on what you hold.
- else:
    Don't name Calloway on a hunch; it isn't settled yet.
}
{deduction_decidable_sc2_collector:
    Quist can be settled on what you hold.
- else:
    Don't name Quist on a hunch; it isn't settled yet.
}
{deduction_decidable_sc2_lecturer:
    Morrow can be settled on what you hold.
- else:
    Don't name Morrow on a hunch; it isn't settled yet.
}
{deduction_decidable_sc2_caretaker:
    Penhallow can be settled on what you hold.
- else:
    Don't name Penhallow on a hunch; it isn't settled yet.
}
and a vouch is a call too.
-> hub

=== ring_seen ===
{ deduction_closed:
    -> after_close
}
I saw the ring on the hall camera. There is only one like it, and Quist is wearing it.
+ [Watch where it goes.]
    ~ sc2_ring_choice = "watch"
    watching, then. He still needs naming. #set_global:sc2_ring_choice:watch
    -> hub
+ [Have it seized at the door. This can't be taken back.]
    ~ sc2_ring_choice = "seize"
    consider it done. #set_global:sc2_ring_choice:seize #verdict:act:sc2_collector
    -> ring_after
+ [Confront him now. This can't be taken back.]
    ~ sc2_ring_choice = "confront"
    then face him down. I'll be listening. #set_global:sc2_ring_choice:confront #verdict:accuse:sc2_collector
    -> ring_after

=== ring_after ===
+ [Go on] -> hub

=== close_check ===
going down closes the case. Anyone you haven't named goes down with you.
+ [Not yet, I want to check something]
    take your time.
    -> hub
+ [Go down.]
    opening the way now. #verdict_close
    -> after_close

=== found_out ===
{ deduction_closed:
    -> after_close
}
they know. We go now. Going down closes the case, and anyone you haven't named goes down with you.
+ [Not yet.]
    it will not wait long.
    -> hub
+ [Go down.]
    going now. #verdict_close
    -> after_close

=== after_close ===
{ sc2_in_undercroft:
    the lantern is right in front of you.
- else:
    the case is closed. The way down opens when you finish with the case notes. The stair is through the reading room.
}
-> rest

= rest
+ [Signing off.] -> signing_off
+ {sc2_in_undercroft and not sc2_won and not sc2_lost} [At the lantern.] -> lantern

=== signing_off ===
night, then. #exit_conversation
-> after_close.rest

=== lantern ===
{ sc2_won:
    -> lantern_done
}
{ sc2_lifted:
    { sc2_vouched_lecturer:
        one seal is already loose. Morrow read the inscription for you.
    - else:
        one seal is already loose. Calloway's plan showed you where it was weak.
    }
}
{ sc2_rite == "guttering":
    the flame barely stands.
}
{ sc2_rite == "kindled":
    the flame is climbing.
}
{ sc2_rite == "blazing":
    the flame roars, and you are not alone down here.
}
-> lantern_choices

=== lantern_choices ===
+ [Step back for now.]
    step back, then. #exit_conversation
    -> lantern_choices
+ {sc2_inside_help and not sc2_cord_cut} [Cut the cord they tied.]
    ~ sc2_cord_cut = true
    someone you vouched for got here first. That cord is theirs. #set_global:sc2_cord_cut:true
    -> lantern_choices
+ {(not sc2_inside_help or sc2_cord_cut) and sc2_seals_broken < sc2_seals - 1} [Break a seal.]
    ~ sc2_seals_broken += 1
    a seal gives way.
    -> lantern_choices
+ {(not sc2_inside_help or sc2_cord_cut) and sc2_seals_broken == sc2_seals - 1} [Break the last seal. This ends the night.]
    ~ sc2_won = true
    the last seal. #set_global:sc2_won:true #complete_task:sc2_night_over #exit_conversation
    -> lantern_done

=== lantern_done ===
the flame is out.
+ [Signing off.]
    night. #exit_conversation
    -> lantern_done
