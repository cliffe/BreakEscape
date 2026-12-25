// ================================================
// Mission 6: Follow the Money - Agent HaX Phone Support
// Financial Investigation Guidance & Event Reactions
//
// PASS 3 P12 (phone-chat rules, phone-chat-minigame.js:532-566):
// - On a re-open with changed globals the engine re-navigates to the knot that
//   owns the first saved choice and replays that knot's leading text. So every
//   choice set lives in a choices-only knot (text knot -> divert -> choices).
//   The resting knot is `hub`; it prints nothing.
// - Event knots check their own state at the top and divert.
// - Phone history is memory-only, so once-only texts have a backstop: the hub
//   keeps sticky options for the Satoshi-KO decision and for Irina's items.
//
// PASS 4 (design):
// - Fix 1: sticky "Which cold slot is the fund?" gives graded nudges for the
//   custody-console puzzle (fund_hint_level); the recap repeats the method.
// - Fix 3: the recap repeats what a turned Irina told the player.
// - Fix 5: the recap asks for flag 4 before the confrontation.
// - Fix 6: freeze = move the coins into a wallet we hold; the watch option
//   says why arresting Satoshi doesn't tip ENTROPY off (pre-signed batch).
// - Fix 15 (part): #exit_conversation after the reply line, not before it.
// Round 2: hub ordered by relevance (urgent and progress-gated first, recap
// near the top, early-game topics retired once spent, general advice cut);
// the slot nudges are a ladder (method / where to start / near-answer); the
// asset decision by phone needs the fund (M1); Irina narrows, never tells (M3).
// ================================================

VAR password_hint_given = false
VAR blockchain_hint_given = false
VAR first_contact = true
// Server trust S9: the engine sets has_<item type> true while HaX still holds an item of that type
// (phone-chat-conversation.js syncItemsToInk), so the relay choices retire as soon as the give lands, and stay on
// offer when the server refused it. (The old relay_*_sent latches were set before the give and blocked a re-ask.)
VAR has_keycard = false
VAR has_text_file = false
VAR fund_hint_level = 0     // PASS 4 fix 1: graded nudges for the slot puzzle

// External variables
VAR player_name = "Agent 0x00"
VAR found_password_lists = false
VAR found_blockchain_evidence = false
VAR found_architects_fund = false
VAR irina_recruited = false
VAR irina_arrested = false
VAR irina_ko = false
VAR guard_resolved = false
VAR satoshi_confronted = false
VAR asset_decision_deferred = false
VAR irina_fate_decided = false
VAR server_passphrase_known = false
VAR irina_badge_obtained = false
VAR irina_badge_cloned = false
VAR irina_exec_badge_given = false
VAR exec_reader_refused = false  // Synced scenario global (R2 M2): the wing reader has refused the player
VAR exec_reader_asked = false    // ink-local: HaX has answered the reader question once this thread
VAR cracking_guide_offered = false
VAR privesc_guide_offered = false
VAR recon_guide_offered = false
VAR druid_guide_offered = false
VAR rfid_guide_offered = false
VAR cracking_guide_hint_given = false
VAR privesc_guide_hint_given = false
VAR recon_guide_hint_given = false
VAR druid_guide_hint_given = false
VAR rfid_guide_hint_given = false
VAR flag1_submitted = false
VAR flag2_submitted = false
VAR flag3_submitted = false
VAR flag4_submitted = false
VAR blockchain_debrief_available = false
VAR fund_debrief_available = false
VAR found_wallet_keys = false
VAR assets_decided = false  // Synced scenario global: freeze or watch sets it; the hub recap reads it
VAR transfer_started = false     // Synced scenario global (m06 S3): Satoshi's sweep is running
VAR sweep_1_lost = false         // Synced scenario global (m06 S3): first $3.2 million has gone
VAR sweep_2_lost = false         // Synced scenario global (m06 S3)
VAR sweep_3_lost = false         // Synced scenario global (m06 S3)
VAR monitoring_enabled = false
VAR satoshi_ko = false
VAR irina_confirmed_slot = false
VAR read_settlement_log = false
VAR entered_data_center = false   // set on first entering the data centre (dialogue pass)
VAR architect_identity_found = false
VAR executive_safe_opened = false
VAR reacted_password_lists = false
VAR reacted_first_server = false
VAR reacted_blockchain = false
VAR reacted_fund = false
VAR reacted_network = false
// Pass 5 alignment (synced scenario globals)
VAR cover_strained = false        // A3: the floor has a reason to ring the FCA
VAR guard_ko = false              // Dialogue C1 (D6-33): synced; the first call knows the guard went down
VAR irina_taken = false           // A4: a detained Irina has been collected
VAR irina_struck = false          // Synced scenario global (office-life delta 4.3): the player hit Irina; a Restart clears it
VAR ready_to_extract = false      // A1: money settled and all four flags in (HaX's mappings); Irina's fate is optional
VAR start_debrief_cutscene = false // Synced scenario global (A1): set by extract_go; opens the debrief
VAR lockpick_guide_offered = false
VAR lockpick_guide_hint_given = false
VAR fingerprint_guide_hint_given = false
VAR minder_passed = false        // Synced scenario global (round 2, R2-m10)
VAR minder_ko = false            // Synced scenario global (round 2, R2-m10)
VAR minder_fighting = false      // Synced scenario global (post-engine follow-ups, 2026-10-16): Kemal hostile right now; a Restart clears it
VAR console_warned = false       // Synced scenario global (scenario design R1, m10)
VAR console_tripped = false      // Synced scenario global (scenario design R1, m10)
VAR minder_walked = false        // Synced scenario global (struggling run A, S1)
VAR minder_challenged = false    // Synced scenario global (round 2, R2-m7): the minder has turned the player back; they are in the wing
VAR resolve_aim_open = false     // Synced scenario global (puzzle chains m5): the player has been in Satoshi's office
VAR satoshi_office_entered = false // Synced scenario global: first entry to Satoshi's office
VAR hax_cover_said = false      // Synced scenario global (PX m06 leg 3 t-b): the recap gave the FCA cover; the briefing-close text skips
VAR signing_record_found = false // Synced scenario global (puzzle chains D2): the signing case is open
VAR server_room_entered = false   // Synced scenario global (regression M4): the server room door is open
VAR ghost_told = false         // local: the Satoshi's Ghost / Ghost Protocol clarification has been spoken
VAR extract_offered = false   // local: the call-in was offered once (survives reload; visit counts do not)
VAR exchange_infiltrated = false // Synced scenario global: Irina's first conversation closed
VAR irina_guidance_asked = false // local: "How do I play Volkova?" already taken
VAR safe_help_level = 0          // local: U-15 safe nudge ladder
VAR signing_case_tried = false   // Synced scenario global (M14): the player has tried Satoshi's signing case
VAR case_help_level = 0          // local: M14 signing-case nudge ladder

// ================================================
// START
// ================================================

=== start ===
// PASS 2 review M5: the preload's run is saved as history and restored on
// open, so the preload is the first call the player sees.
// PASS 3 playtest: after a reload the preload ran with first_contact back at
// true and replayed this intro as an unread message. guard_resolved is a
// synced global that survives the reload; once the player is on the floor
// the intro is stale anyway, so start prints nothing.
{first_contact and not guard_resolved:
    ~ first_contact = false
    -> first_call
}
-> hub

=== first_call ===
#speaker:agent_0x99
You're inside. How's the FCA cover holding?
Tonight's about money. Where it comes in, where it lands, who it pays.
-> first_call_choices

=== first_call_choices ===
// Dialogue C1 (D6-33): the cover answer follows what happened at the checkpoint.
+ {not guard_resolved and not cover_strained} [Holding fine. Nobody's looked twice.]
    Keep it boring. Regulators turn up at crypto exchanges every week.
    -> hub
+ {not guard_resolved and cover_strained and not guard_ko} [The guard caught me at his door.]
    Then he'll ring the FCA. Get to Volkova before the answer comes back.
    -> hub
+ {not guard_resolved and guard_ko} [The guard's down. It was him or the cover.]
    Then somebody finds him soon. Get to Volkova before they do.
    -> hub
+ {not guard_resolved} [What should I focus on first?]
    -> initial_guidance
// Playtest round: a phone first opened late lands here; send it to the recap.
+ {guard_resolved} [I've been busy. Where are we up to?]
    -> recap
+ [I'll message if I need you.]
    I'm here. Any time.
    #exit_conversation
    -> hub

=== initial_guidance ===
Volkova first. The CTO, on the trading floor. She's your way in, and maybe more.
Then the backend. That's where their records live.
Everything after that is joining up the cells' money.
-> hub

// ================================================
// HUB (choices only; the resting knot)
// ================================================

=== hub ===
// Ordered by relevance (m01 support_hub pattern): topics that arrive later in
// the mission come first, spent topics retire, fixed choices sit last.
// PX R1 m21: at most four live topics, plus recap and the exit.

// Pass 5 A1: the call-in (m04 extract_offer). Offered once the money is settled
// and all four flags are in, so the debrief can never open with the backend unfinished.
// Irina's fate stays optional: HaX still nudges if she is undecided.
// Fix (15 Dec): the ring-back call (extract_call) only earns its tap when it has an
// open item to name, i.e. the safe. With the safe resolved the only thing it still
// carried was extract_call's police clock, so this choice keeps a one-line clock in
// its reply and carries the ending check straight through, skipping the extra tap.
+ {h_bring() and not architect_identity_found} [I'm done here. Call me.]
    #place_call:extract_call
    -> DONE
+ {h_bring() and architect_identity_found} [I'm done here. Bring me in. #ending_check]
    {extract_offered:
        Police are close now, so whatever you leave is their evidence. Round the back; they'll flash the headlights twice.
    - else:
        The rest of the police are twenty minutes out, so whatever you leave is their evidence. Round the back; they'll flash the headlights twice.
    }
    #complete_task:call_in_after_sweep
    -> extract_go

// Urgent: the decision Satoshi's KO left open (review B2/M4 safety net).
+ {h_ko() and n1() < 4} [About the fund. I'm ready to decide.]
    -> on_satoshi_ko

// Direct, high up, until sent: the general guide choice below is capped and can drop off,
// which would hide the guide from a player who has just failed the case reader.
+ {h_fpguide()} [Send me the fingerprint guide.]
    -> request_fingerprint_guide

// Story beats, latest first, each retired once the story has moved past it
+ {h_net() and n2() < 4} [The whole estate is mapped. Where does that leave us?]
    ~ reacted_network = true
    -> on_network_complete
+ {h_fund() and n3() < 4} [I've found The Architect's Fund.]
    #place_call:on_architects_fund_discovered
    -> DONE
+ {h_exec_relay() and n4() < 4} [I need the executive badge she signed out.]
    -> relay_exec_badge

// PASS 4 fix 1: sticky, graded nudges for the custody-console puzzle.
+ {h_slot() and n5() < 4} [Which cold slot is the fund?]
    -> fund_hint
+ {h_priya() and n6() < 4} [Talk me through Priya's write-up.]
    ~ reacted_blockchain = true
    -> on_blockchain_discovered
+ {h_flag1() and n7() < 4} [First server is cracked. What now?]
    ~ reacted_first_server = true
    -> on_first_server_cracked
// Puzzle chains R2 (m-R2-4): only while the server room door is still shut.
+ {h_lists() and n8() < 4} [I've got Volkova's wordlist. What do I do with it?]
    ~ reacted_password_lists = true
    -> on_password_lists_found

// Blind m11: the executive reader refuses the CTO clone; the answer must not depend on the toast.
+ {h_reader()} [The executive wing reader won't take my badge.]
    -> exec_reader_help

// M14 (PX R3): opt-in nudge for Satoshi's signing case, only once the player has tried it.
// PX m06 leg 1: exempt from the four-topic cap, like the exec reader, so a player stuck
// on the case always sees it. It still counts toward n10c for the topics below.
+ {h_case()} [His signing case wants a thumbprint.]
    -> case_help

// PASS 3 P9: relayed copies, on request, only for what isn't picked up yet.
+ {h_cto() and n10c() < 4} [I need her office badge.]
    -> relay_cto_badge
+ {h_word() and n11() < 4} [Send me Volkova's wordlist.]
    -> relay_wordlist

// Field guides (Pass 5 minor): one choice, offered while any guide the player
// has met is still unsent; the menu lists only those.
+ {h_guide() and n12() < 4} [Send me a field guide.]
    -> guide_menu

// m06 S5: opt-in pointer for the optional safe; says where to look, never the number.
+ {h_safe() and n13() < 4} [Where do I look for the safe?]
    -> safe_help

// Early-game topics, retired once the player is past them. Hidden once asked.
+ {h_money() and n14() < 4} [Where do I start on the money trail?]
    -> blockchain_help
+ {h_pass() and n15() < 4} [Any tips on their passwords?]
    -> password_help
// Pass 5 minor: stays on offer until her part is settled. PX R1 m21: hide once asked.
+ {h_volk() and n16() < 4} [How do I play Volkova?]
    -> irina_guidance

// Fixed choices, always last. PASS 3 playtest (engine E9): phone history is
// memory-only, so HaX's timed texts are gone after a reload. The recap
// repeats whatever still applies.
+ [Remind me where we are.]
    -> recap
+ [I'm good for now.]
    Copy that. I'm on the thread.
    #exit_conversation
    -> hub

// ================================================
// GENERAL HELP
// ================================================

=== password_help ===
~ password_hint_given = true
// Past the door, only the backend half still helps.
{server_room_entered:
    -> password_backend
}
Crypto shops all do it. A coin name and a year.
Volkova keeps an audit list of the exact words her people pick. Get it. The IT checklist on the checkpoint noticeboard has the rule.
And once one account falls, try that password on the rest. Admins reuse.
-> password_help_choices

=== password_help_choices ===
+ [And on the backend?]
    -> password_backend
+ [Got it.]
    -> hub

=== password_backend ===
The cracking guide covers it. Volkova's list works there too.
Type her words into a file on the Kali box and point John the Ripper at it.
Bare words, no years. The years are for the doors.
-> hub

=== blockchain_help ===
~ blockchain_hint_given = true
The Blockchain Analysis Lab, east off the trading floor. Their analysts will have drawn it.
The public chain gets you as far as the mixer. Past that, you need their own records.
Look for the ransomware wallet and TalentStack's. Both run through HashChain.
-> blockchain_help_choices

=== blockchain_help_choices ===
+ [What's at the end of it?]
    My guess? One wallet every cell draws on.
    If it exists, their records will show where.
    -> hub
+ [Thanks.]
    -> hub

=== irina_guidance ===
~ irina_guidance_asked = true
She wrote the privacy code for "financial freedom". Now it washes ransom money.
Our profile says that keeps her up at night. Not enough to quit.
-> irina_guidance_choices

=== irina_guidance_choices ===
+ [How do I turn her?]
    -> recruitment_strategy
+ [What if she refuses?]
    -> arrest_strategy

=== recruitment_strategy ===
Don't argue privacy with her; she'll win. Put what her code is buying in front of her.
Turned tonight, she opens the mixer before anyone knows she's talked.
-> hub

=== arrest_strategy ===
Then you detain her and the police get her with the evidence. She stops working for them either way.
Try the other way first.
-> hub

=== recap ===
#speaker:agent_0x99
// PX R1 M3: one unmet step in story order, plus a done-so-far count. No full list.
// PX m06 leg 2: one chain, latest milestone first, so exactly one count prints
// (out-of-order routes, such as Satoshi KO'd before the fund is found, used to print two).
{
- ready_to_extract and irina_fate_decided:
    That's the lot. Call me when you want bringing in.
- assets_decided and ready_to_extract:
    That's the lot. Call me when you want bringing in. Volkova is still yours to decide.
- assets_decided and irina_fate_decided:
    Eight steps done so far.
- assets_decided:
    Seven steps done so far.
- satoshi_confronted or satoshi_ko:
    Six steps done so far.
- found_architects_fund:
    Five steps done so far.
- flag3_submitted:
    Four steps done so far.
- server_room_entered or flag1_submitted:
    Three steps done so far.
- recap_met_irina():
    Two steps done so far.
- guard_resolved:
    One step done so far.
- else:
    Nothing done so far.
}
{not guard_resolved:
    // PX m06 leg 3 t-b: hax_cover_said stops the briefing-close timed text
    // (skipIfGlobal, checked at delivery) repeating this cover in the thread.
    ~ hax_cover_said = true
    You're FCA, on a routine visit. You want Dr Irina Volkova, the CTO, on the trading floor.
    There's a guard on the checkpoint. You've an appointment, so act like it.
- else:
    {not recap_met_irina():
        {irina_struck and has_keycard:
            Volkova won't talk to you now. Ask me for a copy of her badge.
        - else:
            Talk to Volkova on the trading floor. Her office is west of it, on RFID, and your cloner reads a badge from across a desk.
        }
    - else:
        {not server_room_entered and not flag1_submitted and not flag3_submitted and not found_architects_fund:
            {not found_password_lists:
                {irina_ko or irina_struck or irina_taken:
                    Volkova kept a wordlist of what people here pick. Ask and I'll send a copy.
                - else:
                    Volkova keeps a wordlist of what people here actually pick. Get it from her.
                }
            - else:
                {not server_passphrase_known:
                    There's an IT checklist on the checkpoint noticeboard. It has their house rule for door passphrases.
                - else:
                    The server room door takes a crypto term and a year. The checklist at the checkpoint gives the year.
                    The term is whatever tops Volkova's list.
                }
            }
        - else:
            {not flag3_submitted and not found_architects_fund:
                {recon_guide_offered and not flag1_submitted:
                    The backend has a data-analytics service listening that shouldn't be. That's your way in. Map first.
                - else:
                    {flag1_submitted and not flag2_submitted:
                        You've one account. Try that password everywhere before anything clever.
                    - else:
                        {flag2_submitted and not flag3_submitted:
                            Next, the financial database. Get that flag in and the drop-site sends the door table.
                        - else:
                            Get onto the backend. The first account is the way in.
                        }
                    }
                }
            - else:
                {not found_architects_fund:
                    {not entered_data_center:
                        The data centre's through the north door of the server room. The code's in the door controller export the drop-site sent.
                    - else:
                        The fund is one of the slots on the data centre's custody console.
                    }
                    {console_warned and not console_tripped:
                        That console's logged one wrong slot already. Another and somebody's phone goes.
                    }
                - else:
                    {not flag4_submitted and not assets_decided:
                        {satoshi_confronted or satoshi_ko or recap_in_wing():
                            You need the vault account off the backend to freeze that wallet. You can watch it without.
                        - else:
                            Get the vault account before you go into the executive wing.
                        }
                    - else:
                    {not satoshi_confronted and not satoshi_ko:
                        {not irina_exec_badge_given:
                            {irina_ko or irina_taken or irina_struck:
                                {
                                - irina_ko:
                                    The spare executive badge was signed out to Volkova. Check where she went down, or ask me for a copy.
                                - irina_taken:
                                    The spare executive badge was signed out to Volkova, and the police have her now. Ask me for a copy.
                                - else:
                                    The spare executive badge was signed out to Volkova. She won't talk to you now. Ask me for a copy.
                                }
                            - else:
                                Volkova has the spare executive badge. She's on the trading floor. The wing is east of the data centre.
                            }
                        - else:
                            {recap_in_wing():
                                You've the badge.
                                {not minder_passed and not minder_ko and not minder_fighting and not minder_walked and not resolve_aim_open:
                                    Satoshi keeps a minder on that corridor. The minder's at Satoshi's door tonight, and the FCA line won't open it.
                                    {irina_recruited and not irina_ko:
                                        Volkova's word will get you past him.
                                    }
                                    Or show him the casualty line on the fund, or fight him.
                                - else:
                                    He's in the corner office. The wallet's your call in there.
                                }
                            - else:
                                You've the badge. East door of the data centre.
                                {not minder_passed and not minder_ko and not minder_fighting and not minder_walked and not resolve_aim_open:
                                    Satoshi keeps a minder on that corridor. The minder's at Satoshi's door tonight, and the FCA line won't open it.
                                    {irina_recruited and not irina_ko:
                                        Volkova's word will get you past him.
                                    }
                                    Or show him the casualty line on the fund, or fight him.
                                }
                            }
                        }
                    - else:
                        {not assets_decided:
                            {transfer_started:
                                He's sweeping it while you stand there. Freeze what's left, or leave it running and watch it.
                            - else:
                                The wallet's still yours to decide. Freeze it, or leave it running and watch it.
                            }
                        - else:
                            {not irina_fate_decided:
                                The money's settled. Volkova isn't. That's your call.
                            - else:
                                {not (flag1_submitted and flag2_submitted and flag3_submitted and flag4_submitted):
                                    Before I pull you out, finish the backend. I want all four flags at the drop-site.
                                - else:
                                    That's everything. Look round if you want, then tell me to bring you in.
                                }
                            }
                        }
                    }
                    }
                }
            }
        }
    }
}
-> hub

=== function recap_met_irina ===
~ return exchange_infiltrated or irina_ko or irina_fate_decided or found_password_lists or irina_badge_obtained or irina_badge_cloned or server_room_entered or flag1_submitted or found_architects_fund

// No scenario global is set on entering the executive wing. These already mean
// the player has reached the minder, the office, or been turned back in the wing.
=== function recap_in_wing ===
~ return minder_challenged or minder_passed or minder_ko or minder_fighting or minder_walked or resolve_aim_open or satoshi_office_entered or signing_case_tried or executive_safe_opened

=== function h_bring ===
~ return ready_to_extract && not start_debrief_cutscene
=== function h_ko ===
// PX m06 leg 2: only once the fund is found; before that the KO call's lone "Not yet" is a dead loop.
~ return satoshi_ko && found_architects_fund && not assets_decided
=== function h_net ===
~ return flag4_submitted && not reacted_network
=== function h_fund ===
~ return fund_debrief_available && not reacted_fund
=== function h_exec_relay ===
~ return (irina_ko or irina_taken or irina_struck) && found_architects_fund && not irina_exec_badge_given && has_keycard
=== function h_slot ===
~ return (entered_data_center or read_settlement_log) && not found_architects_fund
=== function h_priya ===
~ return blockchain_debrief_available && not reacted_blockchain && not found_architects_fund
=== function h_flag1 ===
~ return flag1_submitted && not reacted_first_server && not flag2_submitted && not flag3_submitted
=== function h_lists ===
~ return found_password_lists && not reacted_password_lists && not flag1_submitted && not server_room_entered
=== function h_reader ===
~ return exec_reader_refused && not found_architects_fund && (irina_badge_obtained or irina_badge_cloned) && not irina_exec_badge_given && not exec_reader_asked && not h_exec_relay()
=== function h_case ===
~ return signing_case_tried && not signing_record_found
=== function h_cto ===
~ return (irina_ko or irina_taken or irina_struck) && not irina_badge_obtained && not irina_badge_cloned && has_keycard
=== function h_word ===
~ return (irina_ko or irina_taken or irina_struck) && not found_password_lists && has_text_file
=== function h_guide ===
~ return (druid_guide_offered && not druid_guide_hint_given) or (privesc_guide_offered && not privesc_guide_hint_given) or (cracking_guide_offered && not cracking_guide_hint_given) or (recon_guide_offered && not recon_guide_hint_given) or (rfid_guide_offered && not rfid_guide_hint_given) or (lockpick_guide_offered && not lockpick_guide_hint_given) or (signing_case_tried && signing_record_found && not fingerprint_guide_hint_given)
=== function h_fpguide ===
~ return h_case() && not fingerprint_guide_hint_given
=== function h_safe ===
~ return found_architects_fund && not architect_identity_found && not executive_safe_opened
=== function h_money ===
~ return not blockchain_hint_given && not found_blockchain_evidence && not found_architects_fund
=== function h_pass ===
// Hidden while both door clues are held and the door is still shut: its tips are done with.
~ return not password_hint_given && not flag1_submitted && (server_room_entered or not (server_passphrase_known && found_password_lists))
=== function h_volk ===
~ return not irina_guidance_asked && not irina_ko && not irina_fate_decided && not irina_struck
=== function n1 ===
~ temp n = 0
{h_bring():
    ~ n = 1
}
~ return n
=== function n2 ===
~ temp n = n1()
{h_ko():
    ~ n += 1
}
{h_fpguide():
    ~ n += 1
}
~ return n
=== function n3 ===
~ temp n = n2()
{h_net():
    ~ n += 1
}
~ return n
=== function n4 ===
~ temp n = n3()
{h_fund():
    ~ n += 1
}
~ return n
=== function n5 ===
~ temp n = n4()
{h_exec_relay():
    ~ n += 1
}
~ return n
=== function n6 ===
~ temp n = n5()
{h_slot():
    ~ n += 1
}
~ return n
=== function n7 ===
~ temp n = n6()
{h_priya():
    ~ n += 1
}
~ return n
=== function n8 ===
~ temp n = n7()
{h_flag1():
    ~ n += 1
}
~ return n
=== function n9 ===
~ temp n = n8()
{h_lists():
    ~ n += 1
}
~ return n
=== function n10 ===
~ temp n = n9()
{h_reader():
    ~ n += 1
}
~ return n
=== function n10c ===
~ temp n = n10()
{h_case():
    ~ n += 1
}
~ return n
=== function n11 ===
~ temp n = n10c()
{h_cto():
    ~ n += 1
}
~ return n
=== function n12 ===
~ temp n = n11()
{h_word():
    ~ n += 1
}
~ return n
=== function n13 ===
~ temp n = n12()
{h_guide():
    ~ n += 1
}
~ return n
=== function n14 ===
~ temp n = n13()
{h_safe():
    ~ n += 1
}
~ return n
=== function n15 ===
~ temp n = n14()
{h_money():
    ~ n += 1
}
~ return n
=== function n16 ===
~ temp n = n15()
{h_pass():
    ~ n += 1
}
~ return n

// ================================================
// STORY BEATS
// ================================================

=== on_password_lists_found ===
#speaker:agent_0x99
That's what people here pick for their doors.
Put it next to the house convention and the server room opens.
-> hub

=== on_first_server_cracked ===
#speaker:agent_0x99
{not flag2_submitted:
    That's one account. Try its password on the others before anything clever.
- else:
    The financial database is next. Its flag gets you the door table from the drop-site.
}
-> hub

=== on_blockchain_discovered ===
#speaker:agent_0x99
I've read it. She's good.
Ransom and exploit money goes in, and the payouts come out of one of their cold slots.
She loses it in the middle. Their own records close the gap.
-> on_blockchain_choices

=== on_blockchain_choices ===
+ [Which slot?]
    {entered_data_center:
        The log's on the transaction server behind you.
    - else:
        The settlement log in the data centre says which.
    }
    If she's right, that slot is the account every cell draws on.
    -> hub
+ [So every cell banks here.]
    Every one we've met. Social Fabric, the Insider Threat Initiative, the lot.
    Find the allocation and we'll have the whole shape of it.
    -> hub

=== on_architects_fund_discovered ===
// lint: call-knot
#speaker:agent_0x99
I've got it in front of me.
// Confirm minors (m06): once the fund is decided in Satoshi's office the wallet is no longer "pending".
{not assets_decided:
    $12.8 million still in the wallet, pending for six cells. The advances have already gone.
}
Look who signed it. Satoshi's Ghost. The Crypto Anarchists' leader, and the man in the corner office in the executive wing.
{not ghost_told:
    Not Ghost Protocol, the other name on that page. They're one of the cells being paid.
    ~ ghost_told = true
- else:
    Ghost Protocol, the other name on that page, is one of the cells being paid.
}
-> on_fund_choices

=== on_fund_choices ===
// lint: call-knot
+ [The advances already went out.]
    -> coordinated_attack
+ [Look at the projection line.]
    -> casualty_numbers

=== coordinated_attack ===
// lint: call-knot
Advances first, balances in seventy-two hours. The first stage is already paid for.
{not assets_decided:
    Whatever we do with the wallet only touches what hasn't left.
}
-> critical_choice_preview

=== casualty_numbers ===
// lint: call-knot
Their own estimate, across every operation on that page.
And they've called it "The Architect's Masterpiece".
-> critical_choice_preview

=== critical_choice_preview ===
// lint: call-knot
// Confirm minors (m06): freeze or watch is closed once the fund is decided.
{assets_decided:
    ~ reacted_fund = true
    #exit_conversation
    -> DONE
}
Which leaves you a choice.
Freeze it, and the balances stop tonight. They'll know we were here the moment we do.
Or watch it. Every cell that draws on it shows itself, and the money reaches them.
-> critical_choice_choices

=== critical_choice_choices ===
// lint: call-knot
# keep_open
+ [What do you recommend?]
    -> handler_recommendation
+ [Let me think about it.]
    Take your time. Not too much.
    ~ reacted_fund = true
    #exit_conversation
    -> DONE

=== handler_recommendation ===
// lint: call-knot
Your call. If you want mine:
Watch it. The releases are signed and queued. He can send them early, but he can't call them back, so we map every cell they reach.
~ reacted_fund = true
#exit_conversation
-> DONE

=== on_network_complete ===
#speaker:agent_0x99
// Pass 5 puzzle chains (m3): flag 4 can land in any order, so each line
// checks whether its step is still ahead.
That's the vault account.
{not flag3_submitted:
    The financial database is still open. Its flag gets you the door table.
}
{flag3_submitted and not found_architects_fund:
    Next, the fund itself. It's on the custody console in the data centre.
}
{not satoshi_confronted and not irina_exec_badge_given and not found_architects_fund:
    Satoshi's wing is on an executive badge. The spare's signed out to Volkova.
}
{not irina_fate_decided:
    Volkova's yours to decide about too. Don't leave it to the police by default.
}
// RC play F2: with the fund and Volkova both settled, neither line above answers the question.
// The servers are only done once the first three flags are in too.
{assets_decided and irina_fate_decided:
    {flag1_submitted and flag2_submitted and flag3_submitted:
        The servers are done, the fund's settled, and so is Volkova. Tell me when you want out.
    - else:
        Before I pull you out, finish the backend. I want all four flags at the drop-site.
    }
}
{assets_decided:
    -> hub
}
-> on_network_choices

=== on_network_choices ===
// Satoshi knocked out: there's nobody in his office to decide it with, so decide it here.
+ {satoshi_ko} [What about the wallet?]
    {not found_architects_fund:
        -> satoshi_ko_wait
    }
    Satoshi's down, so it's yours to settle with me. What do we do with it?
    -> satoshi_ko_choice
+ {not satoshi_ko} [What about the wallet?]
    {reacted_fund:
        Same call as before. His office, your choice.
    - else:
        Your call, in his office. Freeze it and the balances stop.
        Watch it and they reach the cells, and we learn who the cells are.
    }
    #exit_conversation
    -> hub
+ {not satoshi_confronted and not satoshi_ko} [I'm going in.]
    He'll be expecting someone. Let it be you.
    #exit_conversation
    -> hub
+ {satoshi_confronted or satoshi_ko} [Understood.]
    #exit_conversation
    -> hub

// ================================================
// FOLLOW THE MONEY: graded nudges (PASS 4 fix 1)
// ================================================

=== fund_hint ===
#speaker:agent_0x99
{not found_blockchain_evidence:
    {entered_data_center:
        The log needs Priya's deposits to match against. Her write-up is in the lab east off the trading floor.
    - else:
        Get Priya's write-up first. It's in the lab east off the trading floor.
    }
    -> hub
}
~ fund_hint_level += 1
{fund_hint_level:
- 1:
    Match each of Priya's deposits to a settlement credit: less the mixer's cut, after its hold. The pool config has both numbers.
- 2:
    Start with the biggest deposit. Look for it less the fee, at least six hours on.
- else:
    Two slots took $2,364,000 that night. Only one took it after the hold, and it took the other two as well.
}
-> hub

// ================================================
// KO RELAYS
// ================================================

// npc_ko:irina_volkova is handled by timed texts in the scenario (PASS 3
// playtest): a forced phone open took over the screen. Since engine 18237332
// her items drop beside her; the hub offers copies on request.

=== safe_help ===
#speaker:agent_0x99
~ safe_help_level += 1
{safe_help_level:
- 1:
    He picked something he sees every day.
- else:
    Three things: the email on Volkova's desk, Priya's margin notes, and the press clipping in his corridor.
}
-> hub

=== case_help ===
#speaker:agent_0x99
~ case_help_level += 1
{case_help_level:
- 1:
    It's his own print it wants. Something he handles and keeps close, somewhere in his part of the building.
- else:
    The framed press clipping in his corridor. His thumb's on the glass.
}
-> hub

=== exec_reader_help ===
#speaker:agent_0x99
~ exec_reader_asked = true
That reader wants the spare executive badge, not the CTO one.
{irina_ko or irina_taken or irina_struck:
    {
    - found_architects_fund and irina_ko:
        Volkova had the spare on her. Check where she went down, or ask me for a copy.
    - found_architects_fund and irina_taken:
        Volkova had the spare on her, and the police have her now. Ask me for a copy.
    - found_architects_fund:
        Volkova still has the spare on her. She won't talk to you now. Ask me for a copy.
    - else:
        Volkova had the spare on her. Find the fund first, then you've a reason to chase it.
    }
- else:
    {found_architects_fund:
        Volkova has it. She's on the trading floor. Ask her.
    - else:
        Ops signed it out to Volkova. Find the fund first, then you've a reason to ask her for it.
    }
}
-> relay_done

=== relay_wordlist ===
{not has_text_file:
    I've nothing left to send. It's all in your kit.
    -> relay_done
}
#give_item:text_file:relayed_password_dictionary
Pulled off her workstation. Sent.
-> relay_done

=== relay_cto_badge ===
{irina_badge_obtained or irina_badge_cloned or not has_keycard:
    I've nothing left to send. It's all in your kit.
    -> relay_done
}
#give_item:keycard:relayed_cto_badge
Rebuilt from the reader logs. Sent. Her office is west off the trading floor.
-> relay_done

=== relay_exec_badge ===
{irina_exec_badge_given or not has_keycard:
    I've nothing left to send. It's all in your kit.
    -> relay_done
}
#give_item:keycard:relayed_executive_badge
Rebuilt from the reader logs. Sent. East door of the data centre.
-> relay_done

=== relay_done ===
+ [Thanks.]
    #exit_conversation
    -> hub

// npc_ko:satoshi_nakamoto. The asset decision comes to the player by phone.
=== on_satoshi_ko ===
#speaker:agent_0x99
{assets_decided:
    -> hub
}
He's down. Extraction's on its way for him.
{not reacted_fund and not ghost_told:
    For the file, that's Satoshi's Ghost, the Crypto Anarchists' leader. Not Ghost Protocol.
    ~ ghost_told = true
}
{found_architects_fund:
    {
    - transfer_started and sweep_3_lost:
        Which leaves the wallet to you. $3.2 million left, and falling. What do we do with it?
    - transfer_started and sweep_2_lost:
        Which leaves the wallet to you. $6.4 million left, and falling. What do we do with it?
    - transfer_started and sweep_1_lost:
        Which leaves the wallet to you. $9.6 million left, and falling. What do we do with it?
    - transfer_started:
        Which leaves the wallet to you. $12.8 million left, and falling. What do we do with it?
    - else:
        Which leaves the wallet to you. $12.8 million still pending. What do we do with it?
    }
- else:
    Which leaves his wallet, and we don't know which slot it is yet.
    -> satoshi_ko_wait
}
-> satoshi_ko_choice

// Fund not found yet: the only open answer is "not yet", so no menu.
=== satoshi_ko_wait ===
#set_variable:asset_decision_deferred=true
The custody console in the data centre. Message me when you've opened it.
#exit_conversation
-> hub

=== satoshi_ko_choice ===
+ {found_architects_fund and found_wallet_keys} [Freeze it. Move it into our wallet before anyone notices he's gone quiet.]
    ~ assets_decided = true
    #set_variable:assets_seized=true
    #set_variable:assets_decided=true
    #complete_task:decide_asset_strategy
    {
    - sweep_3_lost:
        Done. The $3.2 million that hadn't gone out is in a wallet we hold. The advances already reached the cells.
    - sweep_2_lost:
        Done. The $6.4 million that hadn't gone out is in a wallet we hold. The advances already reached the cells.
    - sweep_1_lost:
        Done. The $9.6 million that hadn't gone out is in a wallet we hold. The advances already reached the cells.
    - else:
        Done. The $12.8 million that hadn't gone out is in a wallet we hold. The advances already reached the cells.
    }
    #exit_conversation
    -> hub
+ {found_architects_fund} [Leave it running. I want every cell that reaches for it on a list.]
    ~ assets_decided = true
    #set_variable:monitoring_enabled=true
    #set_variable:assets_decided=true
    #complete_task:decide_asset_strategy
    Tagged and watching. What's left keeps moving, and we'll see every wallet it lands in.
    #exit_conversation
    -> hub
+ {found_architects_fund and not found_wallet_keys} [Not yet. I'll get the release authorisations first.]
    #set_variable:asset_decision_deferred=true
    They're on the vault account on the backend. Last flag. Message me when you have them.
    #exit_conversation
    -> hub

// ================================================
// THE CALL-IN (Pass 5 A1, m04 extract_offer / extract_go)
// Text first, choices in a text-free knot (phone reopen rule). extract_go sets
// start_debrief_cutscene, which opens the debrief (closing_debrief_person's
// mapping). One click: [Bring me in. #ending_check] asks the ending question
// before it is taken, so "Keep going" leaves the call-in task open.
// ================================================

=== extract_call ===
// lint: call-knot
#speaker:agent_0x99
{ extract_offered:
    Police are close now.
- else:
    The rest of the police are twenty minutes out. Whatever you leave in there is their evidence.
}
{not extract_offered and not architect_identity_found:
    {executive_safe_opened:
        You opened his safe and left the file in it, for one.
    - else:
        His safe's still shut, for one.
    }
}
-> extract_choices

=== extract_choices ===
// lint: call-knot
~ extract_offered = true
+ [Bring me in. #ending_check]
    // One click: the ending question (if optionals are open) is asked on this choice, so
    // "Keep going" leaves the call-in task open and nothing is said. Blind m12.
    Round the back. They'll flash the headlights twice.
    #complete_task:call_in_after_sweep
    -> extract_go
+ [Not yet. I'm still looking.]
    Then be quick. They won't wait for you.
    #exit_conversation
    -> DONE

=== extract_go ===
// lint: call-knot
#speaker:agent_0x99
#set_variable:start_debrief_cutscene=true
~ start_debrief_cutscene = true
We'll talk about the money at HQ, not on a phone.
#exit_conversation
-> DONE

// ================================================
// FIELD GUIDES
// ================================================

=== guide_menu ===
#speaker:agent_0x99
Which one?
-> guide_menu_choices

=== guide_menu_choices ===
+ {lockpick_guide_offered and not lockpick_guide_hint_given} [Lockpicking.]
    -> request_lockpick_guide
+ {rfid_guide_offered and not rfid_guide_hint_given} [RFID cloning.]
    -> request_rfid_guide
+ {recon_guide_offered and not recon_guide_hint_given} [Reconnaissance and network mapping.]
    -> request_recon_guide
+ {druid_guide_offered and not druid_guide_hint_given} [Apache Druid RCE.]
    -> request_druid_guide
+ {cracking_guide_offered and not cracking_guide_hint_given} [Offline password cracking.]
    -> request_cracking_guide
+ {privesc_guide_offered and not privesc_guide_hint_given} [Privilege escalation.]
    -> request_privesc_guide
+ {signing_case_tried and not fingerprint_guide_hint_given} [Fingerprints.]
    -> request_fingerprint_guide
+ [Never mind.]
    -> hub

=== request_lockpick_guide ===
#speaker:agent_0x99
~ lockpick_guide_hint_given = true
#set_variable:lockpick_guide_hint_given=true
#give_item:lab-workstation:m06_lockpicking_field_guide
Lockpicking guide sent.
{not guard_resolved:
    The checkpoint door's a cheap lock. The guard's the hard part. Pick while his back's turned.
}
-> hub

=== request_fingerprint_guide ===
#speaker:agent_0x99
~ fingerprint_guide_hint_given = true
#set_variable:fingerprint_guide_hint_given=true
#give_item:lab-workstation:safetynet_field_guide_fingerprints
On its way. Dust lightly, and press out every bubble before you peel the tape.
-> hub

=== request_cracking_guide ===
#speaker:agent_0x99
~ cracking_guide_hint_given = true
#set_variable:cracking_guide_hint_given=true
#give_item:lab-workstation:m06_cracking_field_guide
Offline cracking guide sent.
It turns that readable shadow file into logins. Use Volkova's words as your list, bare. Then try each password on the other accounts.
-> hub

=== request_druid_guide ===
#speaker:agent_0x99
~ druid_guide_hint_given = true
#set_variable:druid_guide_hint_given=true
#give_item:lab-workstation:m06_druid_field_guide
Druid guide sent.
That analytics service runs code it's handed. It just gets you on the box. No flag on it.
-> hub

=== request_privesc_guide ===
#speaker:agent_0x99
~ privesc_guide_hint_given = true
#set_variable:privesc_guide_hint_given=true
#give_item:lab-workstation:m06_privesc_field_guide
Privilege escalation guide sent.
The vault won't crack. One of the other accounts can run sudo, though. Crack that operator login, then read the vault with its rights.
Start with sudo -l to see what it's allowed.
-> hub

=== request_recon_guide ===
#speaker:agent_0x99
~ recon_guide_hint_given = true
#set_variable:recon_guide_hint_given=true
#give_item:lab-workstation:m06_recon_field_guide
Reconnaissance and network mapping guide sent.
Map the segment and fingerprint the services before you start guessing at logins.
-> hub

=== request_rfid_guide ===
#speaker:agent_0x99
~ rfid_guide_hint_given = true
#set_variable:rfid_guide_hint_given=true
#give_item:lab-workstation:m06_rfid_field_guide
RFID cloning guide sent.
The example building's from an earlier job. Same method: identify the protocol, then read from across a desk.
-> hub
