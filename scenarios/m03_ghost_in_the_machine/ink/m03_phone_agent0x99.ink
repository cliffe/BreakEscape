EXTERNAL player_name()

// No game-state EXTERNAL getters. The engine binds only player_name; any other
// EXTERNAL throws at runtime. Progress is read from globals synced from
// globalVariables (declared below), exactly as m02's handler does.

// ---- Progress globals (synced from globalVars) ----
// Engine-written call variables (phone calls plan 2.11); the revelation call reads them.
VAR call_answer_seconds = 0
VAR call_is_callback = false
VAR briefing_played = false
VAR night_confrontation_ready = false
VAR guard_detection_count = 0
VAR flag_scan_submitted = false
VAR flag_ftp_submitted = false
VAR flag_http_submitted = false
VAR flag_distcc_submitted = false
VAR whiteboard_seen = false
VAR roster_seen = false
VAR usb_seen = false
VAR lore_directive_found = false
VAR victoria_fate = ""
// A12: synced. The briefing approach pick shapes the order of HaX's progress lines.
VAR player_approach = ""
// Pass 4 (fix 8): set here when the player tells HaX what the decoded drive says.
// Gates nothing; the debrief says "you decoded it" only when it is true.
VAR directive_decoded = false
// Playtest round: synced globals so "Where do I stand?" reads the night as it is.
VAR guard_told_safetynet = false
VAR guard_bribed = false
VAR guard_challenged = false
VAR danny_fate = ""
VAR receptionist_ko = false
VAR reception_badge_cloned = false
VAR victoria_card_cloned = false
VAR draft_seen = false
VAR clone_call_done = false
// Pass 5 (P1-11/P1-12): extra synced globals the rebuilt hub gates on.
// (flag_distcc_submitted and guard_detection_count are declared above.)
VAR catalogue_seen = false
// Pass 5 (P2-7): set by a wrong answer to the directive check.
VAR directive_guessed = false
// M12b/OC4: set when CyberChef output contains the decoded directive.
VAR directive_read = false
VAR exec_wing_entered = false
// m45: Search Sterling's Office unlocks when this is true (night wing entry, or the night turn after a day office visit).
VAR exec_wing_night = false
// Round 2 (P1-25..P1-28, P1-37): premises and retire conditions for the hints.
VAR clone_read_dropped = false
VAR sterling_on_call_seen = false
VAR guard_knocked_out = false
VAR guard_attacking = false
// Pass 5 (P3-7): a day KO of Sterling changes the recap.
VAR victoria_ko = false
VAR sterling_gone = false // Synced scenario global
VAR sterling_collected = false // Synced scenario global: day-KO Sterling collected by the team (m40)
VAR whiteboard_decoded = false // Synced scenario global (t9)
VAR sterling_clock_armed = false // Synced scenario global
// Pass 5 (P3-19): synced, so the hub can re-offer calls whose text the player missed.
VAR revelation_heard = false
// m26: set when the player promises the whole paper trail at the revelation call.
VAR paper_trail_promised = false
VAR pc_call_done = false
// Local: the catalogue and PC calls have been heard.
VAR catalogue_call_heard = false
VAR pc_call_heard = false
VAR exec_office_entered = false
// D2-14: greet on the first open only; later opens go straight to the hub (m02).
VAR greeted = false
// D5-7: synced (globalVarOnKO on Danny).
VAR danny_ko = false
// Pass 2 blind fixes (B F1): synced. After a KO of Sterling the player calls in
// from the hub; setting this global opens the debrief (closing_debrief mapping).
VAR victoria_choice_made = false
// Server trust S9: the engine sets has_<item type> true while HaX still holds an item of that type
// (phone-chat-conversation.js syncItemsToInk). HaX holds one keycard, the KO relay copy, so this reads
// "the relay copy has not reached the kit".
VAR has_keycard = false
VAR relay_card_sent = false // S9 recheck: set in the give knots, so report_progress claims the card only when a give ran
VAR relay_card_received = false // Synced scenario global: set by the pickup of HaX's relayed card (S9)

// ---- Field-guide exposure flags (offered synced; given tracked locally) ----
VAR lockpicking_guide_offered = false
VAR netexploit_guide_offered = false
VAR cyberchef_guide_offered = false
VAR lockpicking_guide_given = false
VAR netexploit_guide_given = false
VAR rfid_guide_given = false
VAR recon_guide_given = false
VAR cyberchef_guide_given = false
VAR proftpd_guide_given = false

// ---- Local hint tracking ----
VAR hint_confrontation_given = false
VAR hint_rfid_given = false
VAR hint_lockpicking_given = false
VAR hint_password_given = false
VAR hint_encoding_given = false
VAR hint_network_given = false
// Pass 5 (P1-12): one gated hint per stuck point, retired when spent.
VAR hint_sterling_night_given = false
VAR hint_danny_given = false
VAR hint_guard_given = false
VAR hint_safe_given = false
VAR hint_safe_detail_given = false
VAR hint_clone_given = false
VAR hint_guard_hostile_given = false
VAR cloner_explained = false
VAR copy_said = false
VAR extract_offered = false
VAR m01_player_launched_attack = false // Imported (read-only) from m01 player_launched_attack
VAR sable_named = false
// M13: status lines once per state. Reset when that state changes.
VAR said_conference = false
VAR said_office_unread = false
VAR said_guard_unseen = false

// Root divert. When a conversation has ended (-> DONE), the engine restores only
// its variables on the next talk and continues from the root (npc-conversation-
// state.js restoreNPCState). Without this line the root is empty and the player
// sees "(End of conversation)" instead of the start knot's re-entry routing.
-> start

=== start ===
#speaker:agent_0x99
// Pass 5 round 2: a greeting that reads right above or below the first text.
// D2-14: once only. The exit ends on DONE, so every reopen restarts here.
{ not greeted:
    ~ greeted = true
    Here, {player_name()}.
}
-> hub

// Pass 5 (P1-11): m02's progress-gated hub. Topics appear only when they're
// relevant, sit newest-and-most-urgent first, and retire through their own
// "not ..._given" guards. Guides collapse into one "field guides" choice. The
// two fixed choices ("Where do I stand?", exit) sit last, so the hub is never
// empty and a stuck player always has the contextual progress read to fall back on.
=== hub ===
// Pass 2 blind fixes (B F1, user 2026-10-12): a KO'd Sterling no longer ends the
// mission at once. With the case made, the player sweeps the building and calls in
// here when ready to leave. First in the hub: it is the way out.
+ {(victoria_ko or sterling_gone) and night_confrontation_ready and not victoria_choice_made} [I'm done in here. Bring me in.]
    #place_call:extract_call
    -> DONE
// Server trust S9: the relay copy is gated on Sterling's KO record on the server. If that refused
// (or the page reloaded before the give landed) the item is still held, so ask again from here.
+ {victoria_ko and not victoria_card_cloned and not relay_card_received and has_keycard} [Sterling's card never reached my kit. Can you send it again?]
    -> resend_ko_card
// Pass 5 (P3-19): the four calls now arrive as texts the player clicks; a missed or
// dismissed text would lose the call for good, so the hub offers it again (m02 pattern).
+ {flag_distcc_submitted and not revelation_heard} [You wanted to talk about the distcc logs.]
    #place_call:m2_revelation_call
    -> DONE
+ {catalogue_seen and not catalogue_call_heard} [About that catalogue from the safe.]
    -> on_exploit_catalog_found
+ {pc_call_done and not pc_call_heard} [I'm on Sterling's machine. What am I looking for?]
    -> on_victoria_computer_accessed
+ {night_confrontation_ready and victoria_fate == "" and not sterling_gone and not hint_confrontation_given} [How do I play Sterling?]
    -> hint_confrontation
+ {(usb_seen or lore_directive_found) and not directive_decoded} [About the drive from her desk.]
    -> directive_ask
+ {sterling_on_call_seen and not night_confrontation_ready and not hint_sterling_night_given} [Sterling's here tonight but she won't engage. What now?]
    -> hint_sterling_night
+ {clone_call_done and not night_confrontation_ready and danny_fate == "" and not hint_danny_given} [Is there anyone else in the building tonight?]
    -> hint_danny
+ {guard_attacking and not guard_knocked_out and not hint_guard_hostile_given} [The guard's coming for me. What do I do?]
    -> hint_guard_hostile
+ {(guard_detection_count > 0 or guard_challenged) and not guard_attacking and not guard_knocked_out and not guard_told_safetynet and not guard_bribed and not hint_guard_given} [The guard keeps stopping me. How do I get past him?]
    -> hint_guard
+ {clone_call_done and whiteboard_seen and not catalogue_seen and not hint_safe_detail_given} [I can't get the server room wall safe open.]
    -> hint_safe
+ {clone_read_dropped and not victoria_card_cloned and not clone_call_done and not hint_clone_given} [Sterling stepped away and the read dropped.]
    -> hint_clone
+ {(briefing_played and not rfid_guide_given) or (cyberchef_guide_offered and not cyberchef_guide_given) or (netexploit_guide_offered and not recon_guide_given) or (flag_scan_submitted and not netexploit_guide_given) or (flag_scan_submitted and not proftpd_guide_given) or (lockpicking_guide_offered and not lockpicking_guide_given)} [Send me a field guide.]
    -> field_guides
+ {briefing_played and not victoria_card_cloned and not clone_call_done and not hint_rfid_given and not cloner_explained} [How do I clone these keycards?]
    -> hint_rfid
+ {clone_call_done and exec_wing_entered and not exec_office_entered and not hint_lockpicking_given} [How do I get past the locked doors?]
    -> hint_lockpicking
+ {exec_office_entered and not (draft_seen or roster_seen) and not hint_password_given} [How do I get into Sterling's computer?]
    -> hint_password
+ {(cyberchef_guide_offered or netexploit_guide_offered) and not directive_decoded and not hint_encoding_given} [How do I read what I've found?]
    -> hint_encoding
+ {netexploit_guide_offered and not flag_distcc_submitted and not hint_network_given} [Where do I start on their network?]
    -> hint_network
+ [Where do I stand?]
    -> report_progress
+ [Nothing right now]
    { not copy_said:
        ~ copy_said = true
        Copy. Go carefully.
    }
    #exit_conversation
    -> DONE

// Choices-only: the guides on offer and not yet sent (m02 field_guides pattern).
=== field_guides ===
+ {briefing_played and not rfid_guide_given} [The RFID cloning guide.]
    -> request_rfid_guide
+ {cyberchef_guide_offered and not cyberchef_guide_given} [The CyberChef guide.]
    -> request_cyberchef_guide
+ {netexploit_guide_offered and not recon_guide_given} [The recon and network mapping guide.]
    -> request_recon_guide
+ {flag_scan_submitted and not proftpd_guide_given} [The ProFTPD exploitation guide.]
    -> request_proftpd_guide
+ {flag_scan_submitted and not netexploit_guide_given} [The distcc exploitation guide.]
    -> request_netexploit_guide
+ {lockpicking_guide_offered and not lockpicking_guide_given} [The lockpicking guide.]
    -> request_lockpicking_guide
+ [Not now.]
    -> hub

=== hint_confrontation ===
#speaker:agent_0x99
~ hint_confrontation_given = true
If you want a deal, bring the drive from her desk. She's packed to run, so stay between her and the door.
+ [Understood]
    -> hub

=== request_rfid_guide ===
#speaker:agent_0x99
~ rfid_guide_given = true
#set_global:cloner_explained:true
#give_item:lab-workstation:m03_rfid_field_guide
RFID cloning guide sent.
{ not hint_rfid_given:
    Read, crack, emulate. Reception's card is weak defaults -- a dictionary attack is near instant.
    Sterling's is custom keys. Keep her talking while it reads, then run Darkside. About thirty seconds.
}
+ [Received]
    -> hub

=== request_recon_guide ===
#speaker:agent_0x99
~ recon_guide_given = true
#give_item:lab-workstation:m03_recon_field_guide
Reconnaissance guide sent.
Map before you touch anything. nmap the subnet and read the versions. The scan flag's in what the services say when you connect.
+ [Got it]
    -> hub

=== request_proftpd_guide ===
#speaker:agent_0x99
~ proftpd_guide_given = true
#give_item:lab-workstation:m03_proftpd_field_guide
ProFTPD guide sent. That's the backdoor that took St. Catherine's down.
Their FTP box runs the trojaned 1.3.3c build. Anonymous login gets you nothing that matters; the backdoor gets you root.
+ [Got it]
    -> hub

=== request_cyberchef_guide ===
#speaker:agent_0x99
~ cyberchef_guide_given = true
#give_item:lab-workstation:m03_cyberchef_field_guide
CyberChef guide sent.
ROT13, Base64, hex. If a decode still looks scrambled, it's layered -- decode again.
And ROT13 is just a letter shift of 13. If someone picked a different shift, find their number and shift it back.
+ [Received]
    -> hub

=== request_lockpicking_guide ===
#speaker:agent_0x99
~ lockpicking_guide_given = true
#give_item:lab-workstation:m03_lockpicking_field_guide
Lockpicking guide sent.
Light tension, find the binding pin, set it, repeat.
And only once the guard's turned away. Pick in his sightline and you're made.
+ [Received]
    -> hub

=== request_netexploit_guide ===
#speaker:agent_0x99
~ netexploit_guide_given = true
#give_item:lab-workstation:m03_netexploit_field_guide
distcc guide sent.
The legacy distcc daemon on 3632 runs jobs for anyone who asks -- CVE-2004-2687. Point the distcc_exec module at it and the operational logs are yours.
+ [Got it]
    -> hub

// Pass 5 (P1-12): one gated hint per stuck point, offered in the hub only when
// the player is actually at that point, and retired once given.

=== hint_sterling_night ===
#speaker:agent_0x99
~ hint_sterling_night_given = true
She's on a call, back to the door, and she won't deal with you until you put something in front of her.
Finish the network first: recon, the services, the distcc box. Once all four flags are in, go back and face her.
+ [Understood]
    -> hub

=== hint_danny ===
#speaker:agent_0x99
~ hint_danny_given = true
Besides the guard and the receptionist, one: Danny Foster, in the south office off the executive wing.
He drew the recon that made the hospital job possible.
// Endings pass: a day or night KO, or her clock running out, leaves no Sterling to settle with.
Whether he answers for that or gets a way out is partly your call. See him before {victoria_ko or sterling_gone or victoria_fate != "":you leave|you settle with Sterling}.
+ [Got it]
    -> hub

=== hint_guard ===
#speaker:agent_0x99
~ hint_guard_given = true
At night he stops anyone his torch finds. Watch his loop and move while his back's turned.
And never pick a lock where he can see you. If he catches the picks, he stops talking.
{ clone_call_done:
    You can talk your way past him, or pay him, but then he knows your face. Clean is better.
}
+ [Understood]
    -> hub

=== hint_guard_hostile ===
#speaker:agent_0x99
~ hint_guard_hostile_given = true
He's hostile, and he keeps swinging while you're on this phone. Get off it and keep out of his reach, or stand and fight.
He goes down if you fight him, but it goes on the record and it ends any claim to a quiet night.
+ [Understood]
    -> hub

=== hint_safe ===
#speaker:agent_0x99
{ not hint_safe_given and not whiteboard_decoded:
    ~ hint_safe_given = true
    Decode the whiteboard first. It says where the new code went.
- else:
    ~ hint_safe_detail_given = true
    The code isn't on the board. Sable re-coded the safe and saved the new one on her office machine, unsent, as raw source.
    Decode it at the CyberChef workstation.
}
+ [I'll look]
    -> hub

=== hint_clone ===
#speaker:agent_0x99
~ hint_clone_given = true
Her card's custom keys. The cloner needs her close for the whole read, and she steps away when she's wary.
{ receptionist_ko:
    She's wary after reception. Walk that back with her first, then try the board again.
- else:
    Stand at the whiteboard and keep her talking about the lab. Don't push her on ethics or who buys. That's when she walks off.
}
If the read drops, take her back to the board and start again.
+ [Got it]
    -> hub

=== hint_rfid ===
#speaker:agent_0x99
~ hint_rfid_given = true
// Pass 5 (P2-16): asking HaX opens the receptionist's clone choice.
#set_global:cloner_explained:true
Two stages. Reception first. Talk to her and lean in by her lanyard, and the cloner reads her badge.
Weak defaults: read it, crack it, save it. That opens the conference door.
Then Sterling's executive card in the meeting. Custom keys: keep her talking while it reads, then run Darkside. About thirty seconds.
Best moment's at the whiteboard.
+ [Read, crack, emulate. Got it.]
    That order every time. The server room won't open until you emulate her cracked card at the door.
    -> hub

=== hint_lockpicking ===
#speaker:agent_0x99
~ hint_lockpicking_given = true
You've got the pick kit from the start. Sterling's office and the cabinets are keyed. Pick them.
It takes time and it exposes you. Work the lock only when the guard's back is turned.
Get caught at it and he won't argue. He'll come for you.
+ [Understood]
    -> hub

=== hint_password ===
#speaker:agent_0x99
~ hint_password_given = true
People never change the default. That IT slip on her monitor tells you the format.
The founding year's on the plaque in reception. Put the two together.
+ [I'll look]
    -> hub

=== hint_encoding ===
#speaker:agent_0x99
~ hint_encoding_given = true
Take the CyberChef workstation in the server room. Paste anything that looks like nonsense.
ROT13 reads like scrambled English. Base64 is letters, numbers, plus and slash. Hex is pairs of 0-9 and A-F.
And if it's still scrambled after one pass, it's layered. Decode again.
+ [Thanks]
    -> hub

=== hint_network ===
#speaker:agent_0x99
~ hint_network_given = true
The VM terminal in the server room is the only way onto their training network. Scan it first, then work whatever the scan finds.
The FTP box is the ProFTPD backdoor from St. Catherine's.
The web host has the price list, encoded with a shift Sterling picked. The shift's in her mail; check her machine.
distcc is the one that matters -- that's where the operational logs sit. Submit all four at the drop-site terminal.
+ [Got it]
    -> hub

=== report_progress ===
#speaker:agent_0x99
// Playtest round: reads the player's actual state instead of a fixed status.
// M13: drop the once-per-state flags when that state has moved on.
{ not night_confrontation_ready or victoria_fate != "" or sterling_gone or victoria_ko:
    ~ said_conference = false
}
{ draft_seen or roster_seen or usb_seen:
    ~ said_office_unread = false
}
{ guard_detection_count > 0 or guard_challenged or guard_told_safetynet or guard_bribed or guard_knocked_out or guard_attacking:
    ~ said_guard_unseen = false
}
{ not clone_call_done:
    { victoria_card_cloned:
        Sterling's card is saved. Step out into the main hallway when you're done: that ends the day.
        -> report_end
    }
    { victoria_ko:
        // S9 recheck: has_keycard (HaX still holds the copy) wins until the pickup lands, so the claim is only made when true.
        {
        - has_keycard and not relay_card_received:
            Nightshade's copy hasn't reached your kit. Ask me to send it again, then step into the main hallway: that ends the day.
        - relay_card_sent or relay_card_received:
            Nightshade's copy of her card is in your kit. Step out into the main hallway: that ends the day.
        - else:
            Step out into the main hallway when you're ready: that ends the day.
        }
        -> report_end
    }
    { reception_badge_cloned or receptionist_ko:
        You've got the staff badge. Conference room next: Sterling's card, at the whiteboard.
    - else:
        Still the afternoon. Get through the conference reader to reach Sterling.{ not cloner_explained: Stuck on the reader? Ask me how to clone a card.}
    }
    -> report_end
}
{ night_confrontation_ready:
    // Once her car is called, Sterling is the one next step: no Danny, no desk drawer.
    { sterling_clock_armed and victoria_fate == "" and not sterling_gone and not victoria_ko:
        Sterling's about to leave. Conference room, now.
        -> report_end
    }
    { danny_fate == "":
        // Pass 2 blind fixes: after a KO of Sterling there is no "before Sterling".
        // Endings pass: Sterling settled at the confrontation (any fate) is not "before Sterling" either.
        The case is made. If Danny Foster matters to you, see him {victoria_ko or sterling_gone or victoria_fate != "":before you leave|before Sterling}.
    - else:
        // D5-7: true for each Danny outcome.
        {
        - danny_fate == "ko" or danny_ko:
            Network's stripped, the case is made, and Danny's out cold in his office.{victoria_fate == "" and not victoria_ko and not sterling_gone: Sterling's your last move.}
        - danny_fate == "protected":
            Network's stripped, the case is made, and Danny's on his way in.{victoria_fate == "" and not victoria_ko and not sterling_gone: Sterling's your last move.}
        - danny_fate == "exposed":
            Network's stripped, the case is made, and Danny's on the record.{victoria_fate == "" and not victoria_ko and not sterling_gone: Sterling's your last move.}
        - else:
            Network's stripped, the case is made, and Danny's choice is his now.{victoria_fate == "" and not victoria_ko and not sterling_gone: Sterling's your last move.}
        }
    }
    {
    // Endings pass: after the ending warning ("Keep going") the call-in choice is gone and
    // Sterling is no longer waiting, whichever way she was settled.
    // victoria_choice_made with the phone still in hand means the ending is held: the objectives
    // panel shows "End the mission" (ending-check.js), so HaX points there.
    - victoria_choice_made:
        { victoria_fate == "escaped" or sterling_gone:
            Sterling's gone. Finish your sweep, then end it from your objectives list.
        - else:
            Sterling's dealt with. Finish your sweep, then end it from your objectives list.
        }
    - victoria_fate == "recruited" or victoria_fate == "arrested" or victoria_fate == "escaped":
        { victoria_fate == "escaped" or sterling_gone:
            Sterling's gone. Finish your sweep.
        - else:
            Sterling's dealt with. Finish your sweep.
        }
    - victoria_ko:
        Sterling's dealt with. Finish your sweep, then call me and I'll bring you in.
    - sterling_gone:
        Sterling's gone. Finish your sweep, then call me and I'll bring you in.
    - else:
        { not said_conference:
            Sterling's in the conference room.
            ~ said_conference = true
        }
    }
    { victoria_fate == "" and not sterling_gone and not (usb_seen or lore_directive_found):
        And her desk drawer's still got that drive in it{not victoria_ko:, if you want something to bargain with}.
    }
    -> report_end
}
// A12: a thorough player hears the paper-trail nudge first; the others hear it after the flags.
{ player_approach == "cautious" and not (draft_seen or roster_seen or usb_seen) and not said_office_unread:
    Sterling's office hasn't been searched yet, if you want her paper as well as her servers.
    ~ said_office_unread = true
}
{ flag_scan_submitted and flag_ftp_submitted and flag_http_submitted:
    Recon, FTP and pricing are in. Just distcc left -- that's the logs, that's the case.
- else:
    { flag_scan_submitted or flag_ftp_submitted or flag_http_submitted or flag_distcc_submitted:
        Flags are coming in. Keep working the services until all four are in.
    - else:
        Nothing in from their network yet. VM terminal's in the server room. Start with a scan.
    }
}
{ (usb_seen or lore_directive_found) and not directive_decoded:
    { directive_read:
        You've cracked that drive. Tell me what it says.
    - else:
        That drive's still unread. The CyberChef workstation's in the server room.
    }
}
{ player_approach != "cautious" and not (draft_seen or roster_seen or usb_seen) and not said_office_unread:
    Sterling's office hasn't been searched yet, if you want her paper as well as her servers.
    ~ said_office_unread = true
}
{ guard_knocked_out:
    The guard's out cold. The wing's yours, but it's on the record.
    -> report_end
}
{ guard_attacking:
    The guard's after you. Get off the phone and keep out of his reach.
    -> report_end
}
{ guard_told_safetynet:
    The guard knows who you are. Assume Sterling does too.
- else:
    { guard_bribed:
        The guard's been paid. Don't push it.
    - else:
        { guard_detection_count > 0:
            The guard's had trouble with you once already. Don't give him a second go.
        - else:
            { guard_challenged:
                The guard's had a look at you. He'll be watching now.
            - else:
                { not said_guard_unseen:
                    The guard hasn't clocked you yet. Keep it that way.
                    ~ said_guard_unseen = true
                }
            }
        }
    }
}
-> report_end

=== report_end ===
// Endings pass: she asks what the drive says, so the player can answer on the spot.
+ {directive_read and not directive_decoded and not night_confrontation_ready} [About that drive.]
    -> directive_ask
+ [Thanks.]
    Good. Back to it.
    #exit_conversation
    -> DONE

=== on_victoria_computer_accessed ===
#speaker:agent_0x99
// Pass 5 (P3-27): a lingering toast clicked after a hub replay goes straight to the hub.
{ pc_call_heard:
    -> hub
}
~ pc_call_heard = true
You're into her machine. Good.
Client roster, transaction records, anything to the Architect.
{ whiteboard_seen:
    If that board in the server room says what I think, she mails the night team from in there.
    Anything she hasn't sent yet is worth a look.
}
-> hub

=== m2_revelation_call ===
// lint: call-knot
#speaker:agent_0x99
{ revelation_heard:
    #exit_conversation
    -> DONE
}
{
    - call_is_callback: Knew you'd get back to me.
    - call_answer_seconds > 10: Thought I'd lost you.
    - else: Logs are up on my side.
}
There it is. The ProFTPD backdoor, line item on invoice ZDS-2024-0847. Twenty-five thousand, part of a package to Ghost.
And a line under it: "Target Selection Consultation", ten thousand. They chose the hospital for Ghost.
Target line: St. Catherine's Regional. Sable's sign-off on the approval.{ not sable_named: That's Sterling's name on their side.}
St. Catherine's had the buyer's invoice. Now we have the seller's ledger, and a case with a name.
I'm sending the ledger to Command tonight. Above her sign-off there's one more: a single letter, A. The Architect.
-> m2_revelation_choices

// Pass 3c: choices live in text-free knots. When the phone reopens with changed
// globals, the engine re-navigates to the knot owning the current choices and
// replays its text (phone-chat-minigame.js restore), which duplicated this call
// in the history. A choices-only knot replays nothing.
=== m2_revelation_choices ===
// lint: call-knot
+ [Direct chain. Zero Day to Ghost to St. Catherine's. That stands up.]
    It does. One ENTROPY cell invoicing another. I may have it framed.
    -> m2_revelation_impact
+ [They charged extra to hit a hospital. That's intent, on an invoice.]
    That's the line a jury remembers. Keep it.
    -> m2_revelation_impact
+ [If they invoice one cell like this, they invoice all of them.]
    Which is the whole reason you're in there. Finish it.
    -> m2_revelation_impact

=== m2_revelation_impact ===
// lint: call-knot
#speaker:agent_0x99
{ not (usb_seen or lore_directive_found):
    { sterling_clock_armed:
        The logs point at a Phase 2.
    - else:
        The logs point at a Phase 2. We get ahead of it once the paper trail is in.
    }
- else:
    {
    - directive_decoded:
        And it lines up with the directive you read me. Phase 2 has a supplier, and now a ledger.
    - else:
        // PX R5 P3: reading the drive (usb_seen) completes lore_fragment_3, which sets lore_directive_found and texts "Tell me what's on it" 5 s later. This branch only runs after that, so the call carries no second ask.
        The logs point at a Phase 2.
    }
}
-> m2_revelation_impact_choices

=== m2_revelation_impact_choices ===
// lint: call-knot
+ [I'll get everything]
    #set_global:paper_trail_promised:true
    ~ paper_trail_promised = true
    -> m2_revelation_end
+ [We take the whole network down]
    One page at a time. Starting tonight.
    -> m2_revelation_end

=== m2_revelation_end ===
// lint: call-knot
#speaker:agent_0x99
// Pass 4 round 2: marks the end of the revelation call, so the all-flags message
// (erb, revelation_heard mappings) waits until the call has played out.
#set_global:revelation_heard:true
~ revelation_heard = true
// m01 callback: the Council review from the briefing, paid off once, before the one pointer below.
{ m01_player_launched_attack:
    That ledger's on the Council's table at nine. It's how Netherton answers for Shatter.
}
{
    - sterling_gone:
        Finish up. Sterling's gone, so take what evidence you can before you leave.
    - sterling_clock_armed and victoria_fate == "" and not victoria_ko:
        // Endings pass: not once she is knocked out or her fate is settled (call replayed late from the hub).
        // m45: the car text already names the conference room, in either order. Add urgency, not the place.
        She's leaving. Move now.
    - danny_fate == "":
        // m45: Danny is still open, so the timed text is the one next step. Name no place here.
        I'll send you the next name.
    - not (draft_seen or roster_seen or usb_seen) and exec_wing_night and not victoria_ko:
        // m46/t14: a KO'd Sterling gets the "Finish your sweep" text instead, so the call adds no second pointer.
        Her office is next. The paper trail's in there.
}
#exit_conversation
-> DONE

=== on_exploit_catalog_found ===
#speaker:agent_0x99
{ catalogue_call_heard:
    -> hub
}
~ catalogue_call_heard = true
The internal catalogue. Not the price list off their web host: this one has the buyers.
The ProFTPD sale names Ghost and St. Catherine's outright. And there's stock held back for Critical Mass. Phase 2 has a shopping list.
I'm passing the stock list to Command now. They need to work out what Critical Mass plans to hit.
-> hub

=== on_architect_directive_found ===
#speaker:agent_0x99
That drive from her desk. Run it through the CyberChef workstation in the server room{not clone_call_done: tonight} and tell me what it says.
If it's what I think, it's the Architect talking, and the plan goes after hospitals running on generator.
-> directive_answer_choices

// Pass 4 (fix 8): an ungated check on the two-layer decode. A wrong answer costs
// nothing; the right one sets directive_decoded. Choices live in a text-free knot
// so a phone reopen replays nothing (phone-chat rule, E13).
=== directive_ask ===
#speaker:agent_0x99
Go on. What does it say?
-> directive_answer_choices

=== directive_answer_choices ===
+ {not directive_decoded and directive_read} [It starts next year, once the money's in.]
    -> directive_wrong
+ {not directive_decoded and directive_read} [It starts within weeks, this winter.]
    -> directive_right
+ {not directive_decoded and directive_read} [It's on hold until the Architect names a date.]
    -> directive_wrong
+ [I haven't got it to read yet. I'll come back to you.]
    -> directive_later

=== directive_wrong ===
#speaker:agent_0x99
// Pass 5 (P2-7): a wrong answer marks the decode as a guess. The loop stays, so
// the optional task can still complete; the credit and debrief line don't.
~ directive_guessed = true
#set_global:directive_guessed:true
That's not what's on there. I'm logging that one as a guess. Run it again.
-> directive_answer_choices

=== directive_later ===
#speaker:agent_0x99
No rush. Message me when it reads.
-> hub

=== directive_right ===
#speaker:agent_0x99
~ directive_decoded = true
#set_global:directive_decoded:true
...That's the Architect. Zero Day supplies, Critical Mass executes.
{ directive_guessed:
    That's it, after a couple of goes. We take it to Command tonight.
- else:
    Two layers, and you peeled both. We take it to Command tonight.
}
-> hub

=== on_victoria_ko_card ===
#speaker:agent_0x99
#give_item:keycard:relayed_executive_keycard
~ relay_card_sent = true
Well. That's one way to end a job interview.
Her card came off when she went down. Pick it up.
I've sent you a copy as well. Either one opens the server room tonight.
// Pass 5 (R1-1): say what to do next, not only what's in the kit.
// Pass 2 blind fixes: say that the hallway ends the day (testers didn't know).
Step out into the main hallway before anyone finds her. That ends the day.
-> relay_card_done

// Server trust S9: a re-ask when the first give was refused or lost. One short new line.
=== resend_ko_card ===
#speaker:agent_0x99
// A choice kept from before a reload can outlive the item: say so, and give nothing.
{not has_keycard:
    I've nothing left to send. It's all in your kit.
    -> relay_card_done
}
#give_item:keycard:relayed_executive_keycard
~ relay_card_sent = true
Sending the copy again. Check your kit.
-> relay_card_done

// Server trust S9 (review M1): text-free, so the hub is built on the next open, after the give has landed.
=== relay_card_done ===
+ [Thanks.]
    #exit_conversation
    -> hub

// Pass 2 blind fixes (B F1, user 2026-10-12): the way out after a KO of Sterling.
// Text first, choices in a text-free knot (phone reopen rule, E13). Leaving sets
// victoria_choice_made, which opens the debrief (closing_debrief mapping); the
// call-in task completes in the same batch.
=== extract_call ===
// lint: call-knot
#speaker:agent_0x99
{ extract_offered:
    Still in there. That search team's getting restless.
- else:
    ~ extract_offered = true
    Good. Walk out when you're ready. The team's outside.
}
{ not catalogue_seen:
    // Endings pass: catalogue_seen is set on reading the catalogue, not on opening the safe.
    Before you go: the catalogue's still in the server room safe.
}
-> extract_choices

=== extract_choices ===
// lint: call-knot
+ {sterling_gone} [On my way. #ending_check]
    #complete_task:call_in_after_sweep
    -> extract_go_escaped
+ {not sterling_gone} [On my way. #ending_check]
    #complete_task:call_in_after_sweep
    -> extract_go
+ [Not yet. I'm still looking.]
    { sterling_gone:
        Go on, then. The evidence isn't going anywhere.
    - else:
        Go on, then. She's not going anywhere.
    }
    #exit_conversation
    -> DONE

=== extract_go ===
// lint: call-knot
#speaker:agent_0x99
#set_global:victoria_choice_made:true
~ victoria_choice_made = true
{ sterling_collected:
    Come in. The team's already got her.
- else:
    Leave her to us.
}
#exit_conversation
-> DONE

=== extract_go_escaped ===
// lint: call-knot
#speaker:agent_0x99
#set_global:victoria_fate:escaped
#set_global:victoria_choice_made:true
#skip_task:victoria_choice_made
~ victoria_choice_made = true
She's gone. We've got enough to charge her.
#exit_conversation
-> DONE
