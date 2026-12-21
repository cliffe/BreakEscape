INCLUDE m10_carryover_vars.ink
// m10 Full Disclosure: Sione Fonoti, the lock guard (group C). US English (Utah);
// big, slow to speak, polite. NPC id lock_guard (currentKnot talk). OT §4.5.
// `talk`: one option per route that named him; the first three give the card.
// `challenge`: opened by his player_spotted mapping as the cracker closes.
// His two barks are JSON.

VAR fon_quiet = false       // skip the re-entry line once after an exit
VAR fon_card_given = false  // he has handed over (or stood down without) the card
VAR pad_bark_done = false   // Synced scenario global: his "Not my door" pad bark has played (R1 m10 tail)
VAR fon_shift_used = false  // "Shift change" has been tried at the challenge

=== start ===
-> talk

// ---------------------------------------------------------------
// A click on him: polite, slow. One option per naming route.
// ---------------------------------------------------------------
=== talk ===
{fon_quiet:
    ~ fon_quiet = false
- else:
    {
    // Dialogue R1 m5: no card to hand over once the lock is open.
    - outer_lock_open and fon_card_given:
        Sione Fonoti: Door's open, so I guess my shift's done. Go on through.
    // PX-m22 (OC5): opened without his card, he is suspicious.
    - outer_lock_open:
        Sione Fonoti: My card's still on my belt, and that door's open. Somebody's going to ask me how.
    - fon_card_given:
        Sione Fonoti: I'm off shift, far as I'm concerned. Go on through.
    - global_volt_rang_gallery:
        Sione Fonoti: Evening. The power room rang about you. I'm watching that door.
    - else:
        Sione Fonoti: Evening. Nobody comes up the stair at this hour. They told me somebody would tonight. Not why.
    }
}
+ {not fon_card_given and not outer_lock_open and gallery_rota_read} [The rota says you carry the card.]
    ~ fon_card_given = true
    #give_item:notes:gallery_code_card
    Sione Fonoti: It does, huh. Okay. It's only a card. Here. #delivery: slowly after the first sentence, giving in
    {(share_zero_day == "live" or share_zero_day == "traced" or share_resale == "live") and not lock_warning_spoken:
        ~ lock_warning_said = true
        ~ lock_warning_spoken = true
        Sione Fonoti: One more thing. They told me that when this lock opens, something gets sent out. I don't know what.
    }
    -> talk
+ {not fon_card_given and not outer_lock_open and ghost_gift == "card"} [Ghost says you'll want to be off shift.]
    ~ fon_card_given = true
    #give_item:notes:gallery_code_card
    Sione Fonoti: I don't know any Ghost. But I'd like to be off shift. Take it.
    {(share_zero_day == "live" or share_zero_day == "traced" or share_resale == "live") and not lock_warning_spoken:
        ~ lock_warning_said = true
        ~ lock_warning_spoken = true
        Sione Fonoti: One more thing. They told me that when this lock opens, something gets sent out. I don't know what.
    }
    -> talk
+ {not fon_card_given and not outer_lock_open and victoria_gallery == "walked"} [Sterling sent me.]
    ~ fon_card_given = true
    #give_item:notes:gallery_code_card
    Sione Fonoti: The lady in the good coat. She walked right past me. Here, then.
    {(share_zero_day == "live" or share_zero_day == "traced" or share_resale == "live") and not lock_warning_spoken:
        ~ lock_warning_said = true
        ~ lock_warning_spoken = true
        Sione Fonoti: One more thing. They told me that when this lock opens, something gets sent out. I don't know what.
    }
    -> talk
+ {not fon_card_given and not outer_lock_open and vos_outcome == "bought"} [Vos sold you out.]
    ~ fon_card_given = true
    ~ lock_guard_stood_down = true  // puzzle chains P6
    Sione Fonoti: The Dutch guy. Figures. You've got his card, so you don't need mine. I'll stand over here.
    {(share_zero_day == "live" or share_zero_day == "traced" or share_resale == "live") and not lock_warning_spoken:
        ~ lock_warning_said = true
        ~ lock_warning_spoken = true
        Sione Fonoti: One more thing. They told me that when this lock opens, something gets sent out. I don't know what.
    }
    -> talk
+ {fon_card_given or outer_lock_open} [Thanks.]
    Sione Fonoti: Sure. Mind the grating by the stair. It's loose.
    ~ fon_quiet = true
    #exit_conversation
    -> talk
+ {not fon_card_given and not outer_lock_open} [Never mind.]
    // F1: nothing you hold gets him to give the card up, said plainly.
    {not (gallery_rota_read or ghost_gift == "card" or victoria_gallery == "walked" or vos_outcome == "bought"):
        Sione Fonoti: Nothing you've told me gives me a reason to hand over the card. It stays with me.
    }
    Sione Fonoti: Sure. Mind the grating by the stair. It's loose.
    ~ fon_quiet = true
    #exit_conversation
    -> talk

// ---------------------------------------------------------------
// The challenge, as the cracker closes inside his cone.
// "Shift change" works once; anything else, or a second try, turns him.
// ---------------------------------------------------------------
=== challenge ===
~ lock_guard_challenged = true
{fon_shift_used:
    #hostile:lock_guard
    Sione Fonoti: You told me that one already.
    ~ fon_quiet = true
    #exit_conversation
    -> talk
}
{pad_bark_done:
    Sione Fonoti: Not my door, I said. But I still saw you at it. Step away.
- else:
    Sione Fonoti: Hey. That's the core door. Who said you could touch it?
}
// Gated on lock_warning_spoken, not lock_warning_said: his keypad bark is held under the PIN pad
// and dropped once this challenge runs, but its flag is already set, so the warning would be lost.
{(share_zero_day == "live" or share_zero_day == "traced" or share_resale == "live") and not lock_warning_spoken:
    ~ lock_warning_said = true
    ~ lock_warning_spoken = true
    Sione Fonoti: They told me that when it opens, something gets sent out.
}
+ [Shift change. Orders from upstairs.]
    ~ fon_shift_used = true
    Sione Fonoti: Nobody tells me anything. Okay. Go on. #delivery: slowly after the first sentence, giving in
    ~ fon_quiet = true
    #exit_conversation
    -> talk
+ [I don't answer to you. (Fight him.)]
    #hostile:lock_guard
    Sione Fonoti: Then I'm going to have to stop you. Sorry.
    ~ fon_quiet = true
    #exit_conversation
    -> talk
