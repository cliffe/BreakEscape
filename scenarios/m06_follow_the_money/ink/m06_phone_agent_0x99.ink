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
VAR assets_decided = false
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
VAR ready_to_extract = false      // A1: both decisions and all four flags in (HaX's mappings)
VAR start_debrief_cutscene = false // Synced scenario global (A1): set by extract_go; opens the debrief
VAR lockpick_guide_offered = false
VAR lockpick_guide_hint_given = false
VAR minder_passed = false        // Synced scenario global (round 2, R2-m10)
VAR minder_ko = false            // Synced scenario global (round 2, R2-m10)
VAR minder_fighting = false      // Synced scenario global (post-engine follow-ups, 2026-10-16): Kemal hostile right now; a Restart clears it
VAR console_warned = false       // Synced scenario global (scenario design R1, m10)
VAR console_tripped = false      // Synced scenario global (scenario design R1, m10)
VAR minder_walked = false        // Synced scenario global (struggling run A, S1)
VAR resolve_aim_open = false     // Synced scenario global (puzzle chains m5): the player has been in Satoshi's office
VAR signing_record_found = false // Synced scenario global (puzzle chains D2): the signing case is open
VAR server_room_entered = false   // Synced scenario global (regression M4): the server room door is open
VAR extract_offered = false   // local: the call-in was offered once (survives reload; visit counts do not)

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

// Pass 5 A1: the call-in (m04 extract_offer). Offered once both decisions and
// all four flags are in, so the debrief can never open with the backend unfinished.
// Fix (15 Dec): the ring-back call (extract_call) only earns its tap when it has an
// open item to name, i.e. the safe. With the safe resolved the only thing it still
// carried was extract_call's police clock, so this choice keeps a one-line clock in
// its reply and carries the ending check straight through, skipping the extra tap.
+ {ready_to_extract and not start_debrief_cutscene and not architect_identity_found} [I'm done here. Bring me in.]
    #place_call:extract_call
    -> DONE
+ {ready_to_extract and not start_debrief_cutscene and architect_identity_found} [I'm done here. Bring me in. #ending_check]
    The rest of the police are twenty minutes out, so whatever you leave is their evidence. Round the back; they'll flash the headlights twice.
    #complete_task:call_in_after_sweep
    -> extract_go

// Urgent: the decision Satoshi's KO left open (review B2/M4 safety net).
+ {satoshi_ko and not assets_decided} [About the fund. I'm ready to decide.]
    -> on_satoshi_ko

// Story beats, latest first, each retired once the story has moved past it
+ {flag4_submitted and not reacted_network} [The whole estate is mapped. Where does that leave us?]
    ~ reacted_network = true
    -> on_network_complete
+ {fund_debrief_available and not reacted_fund} [I've found The Architect's Fund.]
    #place_call:on_architects_fund_discovered
    -> DONE
+ {(irina_ko or irina_taken or irina_struck) and found_architects_fund and not irina_exec_badge_given and has_keycard} [I need the executive badge she signed out.]
    -> relay_exec_badge

// PASS 4 fix 1: sticky, graded nudges for the custody-console puzzle.
+ {(entered_data_center or read_settlement_log) and not found_architects_fund} [Which cold slot is the fund?]
    -> fund_hint
+ {blockchain_debrief_available and not reacted_blockchain and not found_architects_fund} [Talk me through Priya's write-up.]
    ~ reacted_blockchain = true
    -> on_blockchain_discovered
+ {flag1_submitted and not reacted_first_server and not flag3_submitted} [First server is cracked. What now?]
    ~ reacted_first_server = true
    -> on_first_server_cracked
// Puzzle chains R2 (m-R2-4): only while the server room door is still shut.
+ {found_password_lists and not reacted_password_lists and not flag1_submitted and not server_room_entered} [I've got Volkova's wordlist. What do I do with it?]
    ~ reacted_password_lists = true
    -> on_password_lists_found

// Blind m11: the executive reader refuses the CTO clone; the answer must not depend on the toast.
+ {(irina_badge_obtained or irina_badge_cloned) and not irina_exec_badge_given} [The executive wing reader won't take my badge.]
    -> exec_reader_help

// PASS 3 P9: relayed copies, on request, only for what isn't picked up yet.
+ {(irina_ko or irina_taken or irina_struck) and not irina_badge_obtained and not irina_badge_cloned and has_keycard} [I need her office badge.]
    -> relay_cto_badge
+ {(irina_ko or irina_taken or irina_struck) and not found_password_lists and has_text_file} [Send me Volkova's wordlist.]
    -> relay_wordlist

// Field guides (Pass 5 minor): one choice, offered while any guide the player
// has met is still unsent; the menu lists only those.
+ {(druid_guide_offered and not druid_guide_hint_given) or (privesc_guide_offered and not privesc_guide_hint_given) or (cracking_guide_offered and not cracking_guide_hint_given) or (recon_guide_offered and not recon_guide_hint_given) or (rfid_guide_offered and not rfid_guide_hint_given) or (lockpick_guide_offered and not lockpick_guide_hint_given)} [Send me a field guide.]
    -> guide_menu

// Early-game topics, retired once the player is past them
+ {not blockchain_hint_given and not found_blockchain_evidence} [Where do I start on the money trail?]
    -> blockchain_help
+ {not password_hint_given and not flag1_submitted} [Any tips on their passwords?]
    -> password_help
// Pass 5 minor: stays on offer until her part is settled.
+ {not irina_ko and not irina_fate_decided and not irina_struck} [How do I play Volkova?]
    -> irina_guidance

// m06 S5: opt-in pointer for the optional safe; says where to look, never the number.
+ {found_architects_fund and not architect_identity_found and not executive_safe_opened} [Where do I look for the safe?]
    -> safe_help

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
Crypto shops all do it. A coin name and a year.
Volkova keeps an audit list of the exact words her people pick. Get it. The IT checklist on the checkpoint noticeboard has the rule.
And once one account falls, try that password on the rest. Admins reuse.
-> password_help_choices

=== password_help_choices ===
+ [And on the backend?]
    The cracking guide covers it. Volkova's list works there too.
    Type her words into a file on the Kali box and point John the Ripper at it.
    Bare words, no years. The years are for the doors.
    -> hub
+ [Got it.]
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
{cover_strained and not assets_decided:
    Someone here has a reason to ring the FCA about you now. Don't hang about.
}
{not guard_resolved:
    You're FCA, on a routine visit. You want Dr Irina Volkova, the CTO, on the trading floor.
    There's a guard on the checkpoint. You've an appointment, so act like it.
}
{guard_resolved and not irina_badge_obtained and not irina_badge_cloned and not irina_ko and not irina_fate_decided:
    Volkova's office is west off the trading floor, on RFID. Your cloner reads her badge from across a desk.
}
// Struggling run A (S4): point at the checklist early, for a player who skipped it.
{not server_passphrase_known and not server_room_entered and not found_password_lists:
    There's an IT checklist on the checkpoint noticeboard. It has their house rule for door passphrases.
}
{not found_password_lists and not server_room_entered:
    {irina_ko or irina_struck:
        Volkova kept a wordlist of what people here pick. Ask and I'll send a copy.
    - else:
        Volkova keeps a wordlist of what people here actually pick. Get it from her.
    }
}
{(found_password_lists or server_passphrase_known) and not server_room_entered and not flag1_submitted:
    The server room door takes a crypto term and a year. The checklist at the checkpoint gives the year.
    The term is whatever tops Volkova's list.
}
{guard_resolved and not found_blockchain_evidence:
    Priya Raghavan's write-up, in the lab east off the trading floor. It follows the money into the mixer. Take it.
}
{recon_guide_offered and not flag1_submitted:
    The backend has a data-analytics service listening that shouldn't be. That's your way in. Map first.
}
{flag1_submitted and not flag2_submitted:
    You've one account. Try that password everywhere before anything clever.
}
{flag2_submitted and not flag3_submitted:
    Next, the financial database. Get that flag in and the drop-site sends the door table.
}
{flag3_submitted and not found_architects_fund:
    {not entered_data_center:
        The data centre's through the north door of the server room. The code's in the door controller export the drop-site sent.
    }
    The fund is one of the slots on the data centre's custody console.
    // Scenario design R1 (m10): HaX's first-strike text is lost on a reload.
    {console_warned and not console_tripped:
        That console's logged one wrong slot already. Another and somebody's phone goes.
    }
    {irina_recruited:
        Volkova says it isn't 6120, and nothing inside her six-hour hold is his. She'll check a slot for you.
    }
}
{flag3_submitted and not flag4_submitted:
    Get the vault account before you go upstairs. It's the last box on the backend, and it holds the release authorisations for the cold wallets.
}
{found_architects_fund and not irina_exec_badge_given:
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
}
{found_architects_fund and irina_exec_badge_given and not satoshi_confronted:
    You've the badge. Back stairs, east door of the data centre.
    // Round 2 (R2-m10, R2-M3): only while the minder still stands in the way.
    // Puzzle chains m5: and not once the player has been through his door.
    // m06 S5: once the fund is found Kemal stands at the door, so the slip is closed.
    {not minder_passed and not minder_ko and not minder_fighting and not minder_walked and not resolve_aim_open:
        He keeps a minder on that corridor, and he has the key to Satoshi's door.
        Tonight he's standing at it, and the FCA line won't open it.
        {irina_recruited and not irina_ko:
            Volkova's word will get you past him.
        }
        Or show him the casualty line on the fund, or fight him.
    }
}
{irina_recruited and not architect_identity_found:
    Volkova told you what his safe code means. Put it next to Priya's margin.
}
{satoshi_confronted and not irina_recruited and not architect_identity_found:
    His safe is optional. Priya's margin notes, the clipping in his corridor and Volkova's email all point at it.
}
{satoshi_confronted and found_architects_fund and not assets_decided:
    {transfer_started:
        He's sweeping it while you stand there. Freeze what's left, or leave it running and watch it.
    - else:
        The wallet's still yours to decide. Freeze it, or leave it running and watch it.
    }
}
// Puzzle chains D2: the print kit's beat, once the player has seen the case.
{resolve_aim_open and not signing_record_found:
    His desk has a signing case on a thumb reader.
    Lift his print with the fingerprint kit from something he handles outside the office.
}
{asset_decision_deferred and not found_architects_fund:
    You can't decide about a wallet you haven't found. It's on the custody console.
}
{asset_decision_deferred and found_architects_fund and not found_wallet_keys:
    The release authorisations are on the vault account on the backend. That's the last flag.
}
{assets_decided and not irina_fate_decided:
    The money's settled. Volkova isn't. That's your call.
}
{assets_decided and irina_fate_decided and not (flag1_submitted and flag2_submitted and flag3_submitted and flag4_submitted):
    Before I pull you out, finish the backend. I want all four flags at the drop-site.
}
{assets_decided and irina_fate_decided and flag1_submitted and flag2_submitted and flag3_submitted and flag4_submitted:
    That's everything. Look round if you want, then tell me to bring you in.
}
-> hub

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
Someone will have reused it. Try it on the other accounts first.
Then the financial database. Its flag gets you the door table from the drop-site.
-> hub

=== on_blockchain_discovered ===
#speaker:agent_0x99
I've read it. She's good.
Ransom and exploit money goes in, and the payouts come out of one of their cold slots.
She loses it in the middle. Their own records close the gap.
-> on_blockchain_choices

=== on_blockchain_choices ===
+ [Which slot?]
    The settlement log in the data centre says which.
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
Look who signed it. Satoshi's Ghost. The Crypto Anarchists' leader, and the man in the corner office upstairs.
Not Ghost Protocol, the other name on that page. They're one of the cells being paid.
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
Or watch it. We map every cell that draws on it, and the money reaches them.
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
Watching still works if we detain him. The payout's pre-signed. We keep it quiet until it's gone.
~ reacted_fund = true
#exit_conversation
-> DONE

=== on_network_complete ===
#speaker:agent_0x99
// Pass 5 puzzle chains (m3): flag 4 can land in any order, so each line
// checks whether its step is still ahead.
That's the vault account, and the release authorisations are in your kit.
{not satoshi_confronted and not irina_exec_badge_given:
    Satoshi's wing is on an executive badge. The spare's signed out to Volkova.
}
{not irina_fate_decided:
    Volkova's yours to decide about too. Don't leave it to the police by default.
}
{assets_decided:
    -> hub
}
-> on_network_choices

=== on_network_choices ===
+ [What about the wallet?]
    Your call, in his office. Freeze it and the balances stop.
    Watch it and they reach the cells, and we learn who the cells are.
    #exit_conversation
    -> hub
+ {not satoshi_confronted} [I'm going up.]
    He'll be expecting someone. Let it be you.
    #exit_conversation
    -> hub
+ {satoshi_confronted} [Understood.]
    #exit_conversation
    -> hub

// ================================================
// FOLLOW THE MONEY: graded nudges (PASS 4 fix 1)
// ================================================

=== fund_hint ===
#speaker:agent_0x99
{not found_blockchain_evidence:
    Get Priya's write-up first. It's in the lab east off the trading floor.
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
Three things: the email on Volkova's desk, Priya's margin notes, and the press clipping in his corridor.
-> hub

=== exec_reader_help ===
#speaker:agent_0x99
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
Rebuilt from the reader logs. Sent. Back stairs, east door of the data centre.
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
{not reacted_fund:
    For the file, that's Satoshi's Ghost, the Crypto Anarchists' leader. Not Ghost Protocol.
}
{found_architects_fund:
    {
    - sweep_3_lost:
        Which leaves the wallet to you. $3.2 million still pending. What do we do with it?
    - sweep_2_lost:
        Which leaves the wallet to you. $6.4 million still pending. What do we do with it?
    - sweep_1_lost:
        Which leaves the wallet to you. $9.6 million still pending. What do we do with it?
    - else:
        Which leaves the wallet to you. $12.8 million still pending. What do we do with it?
    }
- else:
    Which leaves his wallet, and we don't know which slot it is yet.
}
-> satoshi_ko_choice

=== satoshi_ko_choice ===
+ {found_architects_fund and found_wallet_keys} [Freeze it. Move it into our wallet before anyone notices he's gone quiet.]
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
    #set_variable:monitoring_enabled=true
    #set_variable:assets_decided=true
    #complete_task:decide_asset_strategy
    Tagged and watching. What's left keeps moving, and we'll see every wallet it lands in.
    #exit_conversation
    -> hub
+ {not found_architects_fund} [Not yet. I need to know which slot it is.]
    #set_variable:asset_decision_deferred=true
    The custody console in the data centre. Message me when you've opened it.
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
{not architect_identity_found:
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
+ [Never mind.]
    -> hub

=== request_lockpick_guide ===
#speaker:agent_0x99
~ lockpick_guide_hint_given = true
#set_variable:lockpick_guide_hint_given=true
#give_item:lab-workstation:m06_lockpicking_field_guide
Lockpicking guide sent.
The checkpoint door's a cheap lock. The guard's the hard part. Pick while his back's turned.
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
