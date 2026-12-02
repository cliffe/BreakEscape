// SC2 "Lamplight": HaX, a phone contact (also the lantern's voice). SC2_CASE_SHEET.md section 11.3.
// No speaker prefix on a phone contact's own lines; each line at most 25 words.
// - start: the timed briefing with the warnings (every call is final, vouching is a call, a knockout names a cultist).
// - hub.choices: "Nothing for now." first; the ring choice, the close and the forced close are gated on not deduction_closed.
// - ring_seen / photo_seen: twin sighting scenes (Quist's ring, Morrow's tattoo), the same shape. "Watch" first and
//   keeps the scene open from the hub; act and confront each go through a confirm with "Not yet." first.
// - close_check / found_out: warned, each with a "Not yet" first; verdict tags on content lines.
// - after_close, lantern, lantern_choices: the end game; the cord, the seals and the last seal read the globals the triggers set.
VAR sc2_briefed = false
VAR sc2_ring_sighted = false
VAR sc2_found_out = false
VAR deduction_closed = false
VAR sc2_ring_choice = ""
VAR sc2_photo_sighted = false
VAR sc2_photo_choice = ""
VAR deduction_verdict_sc2_collector = ""
VAR deduction_verdict_sc2_lecturer = ""
VAR deduction_decidable_sc2_archivist = false
VAR deduction_decidable_sc2_collector = false
VAR deduction_decidable_sc2_lecturer = false
VAR deduction_decidable_sc2_caretaker = false
VAR sc2_in_undercroft = false
VAR sc2_lifted = false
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
Evening. The Pale Lantern Society keeps a lantern in its Undercroft that must never be lit. Some members disagree.
Four members are in tonight. The two cult profiles are on your case notes in the foyer.
Every call is final. Every wrong call, and every cultist you miss, feeds the lantern.
Vouching is a call too. Vouch for a cultist and they walk down ahead of you.
Knocking someone out names them a cultist. Fists are just an accusation with extra steps.
Dunmore takes vouches. Accusations go to their faces. If you spot something, I can act on it.
Tell me when you're going down.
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
+ {sc2_ring_sighted and not deduction_closed and deduction_verdict_sc2_collector == "" and sc2_ring_choice != "seize" and sc2_ring_choice != "confront"} [About that ring.] -> ring_seen
+ {sc2_photo_sighted and not deduction_closed and deduction_verdict_sc2_lecturer == "" and sc2_photo_choice != "seize" and sc2_photo_choice != "confront"} [About that tattoo.] -> photo_seen
+ {not deduction_closed} [I'm going down.] -> close_check
+ {sc2_found_out and not deduction_closed} [They know. Get me down there.] -> found_out

=== hub_wait ===
Stay sharp. Whatever is under that floor has been patient for a very long time. #exit_conversation
-> hub

=== board ===
Open your notes. I'll wait. #trigger_minigame:case-file\|mode=deduction
Right. Back to it.
-> hub

=== nudge ===
{deduction_decidable_sc2_archivist:
    Calloway can be settled on what you hold.
- else:
    Don't name Calloway on a hunch. She isn't settled yet.
}
{deduction_decidable_sc2_collector:
    Quist can be settled on what you hold.
- else:
    Don't name Quist on a hunch. He isn't settled yet.
}
{deduction_decidable_sc2_lecturer:
    Morrow can be settled on what you hold.
- else:
    Don't name Morrow on a hunch. She isn't settled yet.
}
{deduction_decidable_sc2_caretaker:
    Penhallow can be settled on what you hold.
- else:
    Don't name Penhallow on a hunch. He isn't settled yet.
}
And a vouch is a call too. Be as sure of a friend as of a foe.
-> hub

=== ring_seen ===
{ deduction_closed:
    -> after_close
}
That ring you turned up. There's only one like it in the world, and Barnaby Quist is wearing it tonight.
One sign isn't a profile. But I can act on what's seen, if you want.
+ [Watch where it goes.]
    ~ sc2_ring_choice = "watch"
    Watching, then. Come back to me when you're sure, or name him yourself. #set_global:sc2_ring_choice:watch
    -> hub
+ {deduction_verdict_sc2_collector == "" and not deduction_closed} [Have it seized at the door.] -> seize_check
+ {deduction_verdict_sc2_collector == "" and not deduction_closed} [Confront him now.] -> confront_check

= seize_check
Seizing it names Quist a cultist. No apologies afterwards, and no giving it back.
+ [Not yet.]
    Fine. It isn't going anywhere. Neither is he.
    -> hub
+ {deduction_verdict_sc2_collector == "" and not deduction_closed} [Seize it. This can't be taken back.]
    ~ sc2_ring_choice = "seize"
    Done. They'll take it at the door. Politely, then less politely. #set_global:sc2_ring_choice:seize #verdict:act:sc2_collector
    -> ring_after

= confront_check
Confronting him names Quist a cultist, to his face. There's no taking it back.
+ [Not yet.]
    Fine. It isn't going anywhere. Neither is he.
    -> hub
+ {deduction_verdict_sc2_collector == "" and not deduction_closed} [Confront him. This can't be taken back.]
    ~ sc2_ring_choice = "confront"
    Done. You said it to his face. He didn't say a word back. #set_global:sc2_ring_choice:confront #verdict:accuse:sc2_collector
    -> ring_after

=== ring_after ===
+ [Go on] -> hub

=== photo_seen ===
{ deduction_closed:
    -> after_close
}
That tattoo you turned up. A lantern, on the wrist, and Thea Morrow is wearing it tonight.
One sign isn't a profile. But I can act on what's seen, if you want.
+ [Watch where she goes.]
    ~ sc2_photo_choice = "watch"
    Watching, then. Come back to me when you're sure, or name her yourself. #set_global:sc2_photo_choice:watch
    -> hub
+ {deduction_verdict_sc2_lecturer == "" and not deduction_closed} [Have her held at the door.] -> hold_check
+ {deduction_verdict_sc2_lecturer == "" and not deduction_closed} [Confront her now.] -> confront_check

= hold_check
Holding her names Morrow a cultist. No apologies afterwards, and no letting her go.
+ [Not yet.]
    Fine. It isn't going anywhere. Neither is she.
    -> hub
+ {deduction_verdict_sc2_lecturer == "" and not deduction_closed} [Hold her. This can't be taken back.]
    ~ sc2_photo_choice = "seize"
    Done. They'll hold her at the door. Politely, then less politely. #set_global:sc2_photo_choice:seize #verdict:act:sc2_lecturer
    -> photo_after

= confront_check
Confronting her names Morrow a cultist, to her face. There's no taking it back.
+ [Not yet.]
    Fine. It isn't going anywhere. Neither is she.
    -> hub
+ {deduction_verdict_sc2_lecturer == "" and not deduction_closed} [Confront her. This can't be taken back.]
    ~ sc2_photo_choice = "confront"
    Done. You said it to her face. She didn't say a word back. #set_global:sc2_photo_choice:confront #verdict:accuse:sc2_lecturer
    -> photo_after

=== photo_after ===
+ [Go on] -> hub

=== close_check ===
Going down closes the case. Anyone you haven't named goes down with you, as they are.
+ [Not yet, I want to check something]
    Take your time. The lantern won't, but you should.
    -> hub
+ [Go down.]
    Opening the way. Finish with your case notes and the stair is yours. #verdict_close
    -> after_close

=== found_out ===
{ deduction_closed:
    -> after_close
}
They know what you're doing. We go now, before they light it without you.
Going down closes the case. Anyone you haven't named goes down with you.
+ [Not yet.]
    It won't wait long. Neither will they.
    -> hub
+ [Go down.]
    Going now. Mind the stair. It was built by people who liked the dark. #verdict_close
    -> after_close

=== after_close ===
{ sc2_in_undercroft:
    The lantern's on the plinth in front of you. Go and look it in the eye.
- else:
    The case is closed. The way down opens when you finish with the case notes. The stair is through the reading room.
}
-> rest

= rest
+ [Signing off.] -> signing_off
+ {sc2_in_undercroft and not sc2_won and not sc2_lost} [At the lantern.] -> lantern

=== signing_off ===
Night, then. Keep your torch on. #exit_conversation
-> after_close.rest

=== lantern ===
{ sc2_won:
    -> lantern_done
}
{ sc2_lifted:
    One seal is already loose. Someone you trusted tonight showed you where it was weak.
}
{ sc2_rite == "guttering":
    The flame barely stands. Your calls starved it. Lovely.
    It leans towards you as you come close, as if it wants to remember who did that.
}
{ sc2_rite == "kindled":
    The flame is climbing. Something you did tonight fed it.
}
{ sc2_rite == "blazing":
    The flame roars, and you are not alone down here. Mind your back.
}
-> lantern_choices

=== lantern_choices ===
+ [Step back for now.]
    Step back, then. It'll keep. Unfortunately. #exit_conversation
    -> lantern_return
+ {sc2_inside_help and not sc2_cord_cut} [Cut the cord they tied.]
    ~ sc2_cord_cut = true
    Someone you vouched for got here first. That cord is theirs. #set_global:sc2_cord_cut:true
    -> lantern_choices
+ {(not sc2_inside_help or sc2_cord_cut) and sc2_seals_broken < sc2_seals - 1} [Break a seal.]
    ~ sc2_seals_broken += 1
    The seal cracks like old ice. The flame flinches.
    -> lantern_choices
+ {(not sc2_inside_help or sc2_cord_cut) and sc2_seals_broken == sc2_seals - 1} [Break the last seal. This ends the night.]
    ~ sc2_won = true
    { sc2_rite == "guttering":
        It tries to flare at you and can't find the fuel. Your calls saw to that.
    }
    The last seal. Go on, then. Snuff it. #set_global:sc2_won:true #complete_task:sc2_night_over #exit_conversation
    -> lantern_done

=== lantern_return ===
Back at the lantern. It hasn't moved. Neither have the seals.
-> lantern_choices

=== lantern_done ===
The flame's out. Best sound I've heard all year.
+ [Signing off.]
    Night. Sleep with the lights on. Just not that one. #exit_conversation
    -> lantern_done
