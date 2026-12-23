// ================================================
// Awareness E20, full episode: Zainab Hussain (person, Training Room)
// Tarrowby Logistics field service engineer, 30s, British Bangladeshi, wears a
// hijab; eight years working from vans, cafés and trains, and once left a tablet
// on a train herself. The on-the-road explainer: she frames the authorised two
// days, then the kiosk does the rest. She voices Tarrowby's controls (the VPN
// Tarrowby Connect, device encryption, remote lock and wipe, the 24/7 service
// desk) as the organisation's controls, not staff duties.
// Her record carries the mapping that completes the two-days aim when the
// mistake stage is done and the defend half when
// episode_e20_remote_and_mobile_working_defend_complete changes; the ink only reads
// that done global, for its welcome/done line.
// Resting point is the hub (m03 hub_quiet pattern): the goodbye parks there
// quietly, and a re-talk re-enters it and says the line that fits the moment.
// TONE (E20 brief sections 9, 12, 18): no blame, no villains; working on the
// road is normal and fine. Nobody is ever in trouble for reporting.
// Placeholder sprite (female_blowse) until the PixelLab reset.
//
// Host spoken lines (E20 brief section 8 welcome, section 8b done):
//  - Welcome: the welcome branch below.
//  - On completion (defend done): the done branch below.
//  - The hand-off from the montage into the defend half ("See how little it
//    took? ...") is delivered by the runner as strings.defendIntro (mistake.json),
//    NOT here: the hub only rests before and after the kiosk, so a mid-episode
//    global would be needed to say it in ink (same as E16).
// ================================================

VAR episode_e20_remote_and_mobile_working_defend_complete = false
VAR kit_defend_done = false
VAR kit_caught = false
VAR kit_key_caught = false
VAR kit_ca20_host_said = false
VAR kit_ca20_out = false  // Synced scenario global
VAR kit_ca20_done = false  // Synced scenario global
VAR hub_quiet = false
VAR ca20_trap_given = false
VAR ca20_trap_done = false
VAR ca20_cafe_open = false
VAR ca20_cafe_done = false
VAR ca20_wifi_pick = "" // Synced scenario global
VAR ca20_call_pick = "" // Synced scenario global
VAR ca20_call_overheard = false // Synced scenario global
VAR ca20_laptop_pick = "" // Synced scenario global
VAR kit_hotel_caught = false // Synced: the hotel look-alike network was reported, deleted or checked in the sort

=== start ===
// First talk, or a restart after a reload: the same routing as the hub's
{ ca20_trap_given && not ca20_trap_done:
    -> trap_again
}
{ ca20_cafe_open && not ca20_cafe_done:
    -> cafe_again
}
-> hub

=== hub ===
// A re-talk resumes here (person-chat re-enters the knot that owns the choices),
// so the ca20 beats route from inside the hub, under the quiet check
{ hub_quiet:
    ~ hub_quiet = false
- else:
    { ca20_trap_given && not ca20_trap_done:
        -> trap_again
    }
    { ca20_cafe_open && not ca20_cafe_done:
        -> cafe_again
    }
  { kit_ca20_out && not kit_ca20_done:
    Zainab Hussain: Chidi's waiting for you at his desk.
  - else:
    { kit_defend_done && not kit_ca20_host_said:
        { kit_key_caught:
            { kit_caught:
                Zainab Hussain: In the sort, you treated the page asking for your work password as the trap it was.
                { ca20_wifi_pick == "sign_in_fake" || ca20_wifi_pick == "sign_in_planted":
                    Zainab Hussain: In the café you'd already signed in to one, so that's the one to remember.
                }
            - else:
                { ca20_wifi_pick == "sign_in_fake" || ca20_wifi_pick == "sign_in_planted":
                    Zainab Hussain: You picked out the page that wanted your work password in the sort. In the café you'd already signed in to one, so that's the one to remember.
                - else:
                    Zainab Hussain: You stopped the one that counted, the page after your work password, before it opened the account.
                }
            }
        - else:
            Zainab Hussain: Working on the move is the job, but a password typed into a fake Wi-Fi page hands someone your account.
        }
        { not kit_hotel_caught:
            Zainab Hussain: At the hotel, the strong one shouting FREE wasn't the name on your key-card sleeve. Anyone can call a hotspot that. Check at the desk, or use your own.
        }
        { ca20_call_overheard || ca20_laptop_pick == "leave_it":
            Zainab Hussain: In the café, a code read out loud or a screen left lit is as good as handed over. Lock up, and ring back from somewhere private.
        - else:
            { ca20_call_pick == "call_back" && ca20_laptop_pick == "take_it":
                Zainab Hussain: And in the café you locked up and stepped out to ring the code back in private. That's the habit.
            }
        }
        Zainab Hussain: Join the exact name the venue's posted, from the board or the staff. A stronger signal, or a "FREE" in the name, proves nothing on its own.
        Zainab Hussain: A copy can carry that exact name too, so the name can't tell you who runs it. The payoff is a sign-in page asking for your work password.
        Zainab Hussain: So let the VPN connect before you work, or use your phone's hotspot, and never give a Wi-Fi page your work password.
        Zainab Hussain: And ring the service desk the moment a device goes missing. Reported fast, it's locked in minutes.
        ~ kit_ca20_host_said = true
    - else:
    { episode_e20_remote_and_mobile_working_defend_complete:
        Zainab Hussain: That's both sides done. On the venue's own network with the VPN, ordinary work is fine.
        Zainab Hussain: A Wi-Fi page asking for your work password is always a fake. When you're not sure, use your phone's hotspot.
        Zainab Hussain: Keep your devices with you, and if you lose one, ring the service desk straight away, day or night. Nobody's ever in trouble for reporting.
    - else:
        Zainab Hussain: Welcome to Tarrowby's remote-working training. I'm out of the office more than I'm in it, so this one's close to my heart.
        Zainab Hussain: Working on the road is normal and fine. It's the small things that catch people.
        Zainab Hussain: A screen someone reads, a call someone hears, a bag left for a minute, a password typed into the wrong Wi-Fi page.
        Zainab Hussain: I'll walk you through two days, then you sort the real networks from the fakes. Nothing here is a real password.
    }
    }
  }
}
+ [Thanks, Zainab.]
    Zainab Hussain: Any time.
    ~ hub_quiet = true
    #exit_conversation
    -> hub

// ---- ca20 café beats (world beats set_trap and cafe_day) ----
=== set_trap ===
Zainab Hussain: Before we're you, we're them. Half the depot buys its coffee here. #delivery: stepping into the attacker host role, conspiratorial but light
#give_item:rogue_ap:ca20_kit_rogue_ap
Zainab Hussain: This box copies a Wi-Fi name. Tuck it in the big leafy plant in the corner, past the tables, then open its console. #delivery: stepping into the attacker host role, conspiratorial but light
~ ca20_trap_given = true
Zainab Hussain: Scan first. Then copy the one the regulars already trust. #delivery: stepping into the attacker host role, conspiratorial but light
-> trap_choices

=== trap_again ===
Zainab Hussain: The big leafy plant in the corner, past the tables. Nobody looks at it till lunch. #delivery: a quick reminder, amused
-> trap_choices

=== trap_choices ===
+ [Which plant was it?]
    -> trap_again
+ [On it.]
    ~ hub_quiet = true
    #exit_conversation
    -> hub

=== trap_reasoning ===
Zainab Hussain: His laptop joined your copy, not the café's own. Why do you reckon it picked yours? #delivery: stepping back into the attacker host role, curious
// Her reply starts from the player's own answer
+ [The stronger signal.]
    Zainab Hussain: Stronger signal, and the same name he already knew. Nobody checks who runs a network. #delivery: explaining the attacker's thinking, plain and unhurried
    Zainab Hussain: Same name, letter for letter. On his screen there was nothing to tell them apart. #delivery: explaining the attacker's thinking, plain and unhurried
    Zainab Hussain: And the page asked for more than a café ever needs. That's where his work password went. #delivery: explaining the attacker's thinking, plain and unhurried
    -> trap_reasoning_close
+ [The same name.]
    Zainab Hussain: Same name, letter for letter. On his screen there was nothing to tell them apart. #delivery: explaining the attacker's thinking, plain and unhurried
    Zainab Hussain: Stronger signal, and the same name he already knew. Nobody checks who runs a network. #delivery: explaining the attacker's thinking, plain and unhurried
    Zainab Hussain: And the page asked for more than a café ever needs. That's where his work password went. #delivery: explaining the attacker's thinking, plain and unhurried
    -> trap_reasoning_close
+ [The page it showed him.]
    Zainab Hussain: And the page asked for more than a café ever needs. That's where his work password went. #delivery: explaining the attacker's thinking, plain and unhurried
    Zainab Hussain: Stronger signal, and the same name he already knew. Nobody checks who runs a network. #delivery: explaining the attacker's thinking, plain and unhurried
    Zainab Hussain: Same name, letter for letter. On his screen there was nothing to tell them apart. #delivery: explaining the attacker's thinking, plain and unhurried
    -> trap_reasoning_close

=== trap_reasoning_close ===
Zainab Hussain: Tomorrow you're the customer. Same café, same box in the plant. #delivery: turning the page, warmer
+ [Back to the kiosk.]
    ~ ca20_trap_done = true
    ~ hub_quiet = true
    #exit_conversation
    -> hub

=== cafe_day ===
Zainab Hussain: Day two, and it's you at the table now. #delivery: warm, switching back to herself
-> cafe_again_body

=== cafe_again ===
-> cafe_again_body

=== cafe_again_body ===
Zainab Hussain: Get online, get a coffee, take your calls. Do it how you'd really do it. #delivery: warm and encouraging
+ [Will do.]
    ~ hub_quiet = true
    #exit_conversation
    -> hub
