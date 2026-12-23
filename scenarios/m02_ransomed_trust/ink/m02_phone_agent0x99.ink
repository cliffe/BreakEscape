// ===========================================
// PHONE NPC: Agent HaX (Handler Support)
// Mission 2: Ransomed Trust
// Break Escape - Remote Support, Tutorial Guide, Moral Sounding Board
// ===========================================

// ---- Local hint tracking (never synced to globalVars) ----
VAR hint_start_given = false
VAR hint_lockpick_given = false
VAR hint_password_given = false
VAR hint_wall_safe_given = false
VAR seen_wall_safe = false // Synced: the player has been in the security office
VAR reeves_safe_opened = false // Synced: the wall safe's override form has been read
VAR pin_cracker_found = false // Synced: the player has the PIN cracker
VAR hint_vm_given = false
VAR hint_encoding_given = false
VAR hint_pin_given = false
VAR pin_hint_narrowed = false
VAR pin_hint_plaque_given = false // R4 m8: the whole PIN-safe ladder has been given, so the hub choice goes
VAR keypad_hint_pointed = false
VAR keypad_nudge_sent = false // Synced scenario global: set by the S7 Boardroom keypad text (hint layer 1)
VAR hint_ransom_given = false
VAR lockpicking_guide_hint_given = false // Synced scenario global (set_global in request_lockpicking_guide); read by the timed offer's skipIfGlobal
VAR ssh_guide_hint_given = false
VAR privesc_guide_hint_given = false
VAR scanning_guide_hint_given = false
VAR vulnerability_guide_hint_given = false
VAR exploitation_guide_hint_given = false
VAR scanning_exploitation_guide_hint_given = false
VAR infoleak_note_hint_given = false
VAR cyberchef_guide_hint_given = false
VAR ghost_reaction_discussed = false
VAR ghost_deal_discussed = false
VAR board_email_discussed = false
VAR ideology_discussed = false
VAR first_contact = true

// ---- Mission state vars (synced from globalVars by engine at call-open) ----
VAR dr_kim_met = false
VAR flag_ssh_submitted = false
VAR flag_proftpd_submitted = false
VAR flag_database_submitted = false
VAR flag_ghost_log_submitted = false
VAR offline_keys_recovered = false
VAR restore_manifest_obtained = false
VAR ghost_key_material_obtained = false
VAR lockpicking_guide_offered = false
VAR ssh_guide_offered = false
VAR privesc_guide_offered = false
VAR scanning_guide_offered = false
VAR field_kit_connected = false
VAR vulnerability_guide_offered = false
VAR exploitation_guide_offered = false
VAR scanning_exploitation_guide_offered = false
VAR infoleak_note_offered = false
VAR board_coverup_email_found = false
VAR ransom_decision_made = false
VAR ghost_deal_accepted = false
VAR ghost_deal_refused = false // Synced scenario global: the player turned down Ghost's keys-for-evidence offer
VAR ghost_contacted_player = false
VAR mission_complete = false
VAR relay_decision_sent = false // Synced scenario global: the send or the no-send has run
VAR relay_closed = false // Synced scenario global: the relay is closed and the ending is under way
VAR log_pointer_moot = false // Synced scenario global: the player has been told that Ghost's log and the lockbox come next
VAR relay_pointer_moot = false // Synced scenario global: the player has been told, or has seen, that the relay is the last step
VAR cover_burned = false
VAR cover_restored = false
VAR bernie_trusts_player = false
VAR staff_lanyard_obtained = false
VAR insider_identified = false // Synced scenario global: Graham Reeves named as the insider (by badge SC-4471 here); also set when the player names him to his face (m02_npc_asset)
VAR insider_evidence_partial = false
VAR insider_badge_id_found = false
VAR reached_security_office = false
VAR ghost_offer_made = false
VAR cyberchef_guide_offered = false
VAR inspected_asset_post = false
VAR slow_path_window_open = false
VAR bed4_manually_stabilised = false
VAR patient_bed4_deceased = false
VAR val_opened_office = false
VAR ghost_keys_used = false
// Playtest loop round 1 (A10): what the player has read, for the naming reasons and nudges.
VAR read_handover_board = false
VAR read_night_rota = false
VAR reeves_known = false
VAR night_security_supervisor_ko = false // Synced scenario global: Reeves knocked out
VAR val_named_reeves = false // Synced scenario global: Val has told the player about Reeves (set in m02_npc_security_guard)
// Round 2 (BS1/CF-G): the server-room card is in hand.
VAR keycard_held = false
VAR lore_ghosts_manifesto_found = false
// Synced scenario global: Gary's password list has been read.
VAR password_hints_found = false
// Synced scenario globals: Val met or challenged (set in m02_npc_security_guard).
VAR val_met = false
VAR val_challenged = false
// Round 3 (struggle M4)
VAR attacked_guard = false
VAR guard_knocked_out = false
// Synced scenario globals (globalVarOnKO): Gary or Sister Doyle knocked out.
VAR gary_ko = false
VAR ward_nurse_ko = false
// Ward 3 strike (S7a): synced global, true while Ghost's pump change is live. The nudge level is local.
VAR bed2_crisis_live = false
VAR entered_menu_in_crisis = false // set when a hint is opened from the hub: true if the strike was already live then
VAR ghost_clinical_cut = false
VAR bed2_pump_isolated = false // synced: Bed 2's pump is off the network and Doyle has it
VAR crisis_nudge_level = 0
VAR found_boardroom_code = false
VAR in_conference_room = false // synced global: the player is standing in the boardroom

// Local
VAR cover_advice_given = false
VAR named_suspect = ""
VAR insider_advice_given = false
VAR doors_asks = 0
VAR doors_tier = 0

EXTERNAL player_name()

// ===========================================
// ENTRY POINT
// ===========================================

=== start ===
{first_contact:
    ~ first_contact = false
    -> first_call
}
-> support_hub

=== first_call ===
#speaker:agent_0x99

{player_name()}. You're in. Good.

Front desk first. Then Gary in IT.
-> first_call_choices

// Playtest round: the opening menu rests in its own choices-only knot. After a reload
// (or once the player is past the front desk) it hands straight over to the hub.
=== first_call_choices ===
{dr_kim_met or cover_burned or flag_ssh_submitted:
    -> support_hub
}
+ [Understood.]
    Copy. Message me when you need me.
    -> support_hub

+ [What should I know going in?]
    If a door needs a key, ask reception. Anything else, ask whoever's next to it.
    -> support_hub

+ [Anything I should be careful of?]
    The failure in there will make you angry. Gary Whitlock warned them seven times and got told to stop escalating. Feel it later.
    And be careful who you're rude to. You'll need one of them to vouch for you tonight, and you won't know which until too late.
    -> support_hub

// ===========================================
// SUPPORT HUB  --  gated by mission state
// Options only appear when they're relevant
// ===========================================

=== support_hub ===
#speaker:agent_0x99

// Round 3 (pass 4 crowded-hub): m01's pattern. Topics that arrive later in the
// mission sit first, so the newest and most relevant choices are at the top; spent
// topics retire through their "not ..._given/_discussed" guards; the two fixed
// choices ("Remind me where we are", exit) sit last. Bed 4 stays on top because its
// window is timed and a patient's breathing depends on it. Follow-ups that go stale
// sit in choices-only knots that re-check their own state (PASS3 phone rule).

+ {bed2_crisis_live and not bed2_pump_isolated} [Ghost says one of the Ward 3 pumps is theirs. Where do I look?]
    -> crisis_nudge

+ {slow_path_window_open and not bed4_manually_stabilised and not patient_bed4_deceased} [Bed 4. What do I do?]
    -> bed4_help

+ {ransom_decision_made and not mission_complete and not bed2_crisis_live and not (slow_path_window_open and not bed4_manually_stabilised and not patient_bed4_deceased)} [I've made the recovery decision  --  what's left?]
    -> hint_press_terminal

// The locked keypad's text says "Ask me if you're stuck" (S7); this is where the player asks.
+ {keypad_nudge_sent and not found_boardroom_code and not inspected_asset_post and not relay_decision_sent and not in_conference_room} [Who'd have the boardroom code?]
    -> hint_boardroom_keypad

+ {ghost_deal_accepted and ghost_keys_used and ransom_decision_made and not ghost_deal_discussed and not relay_decision_sent} [I took Ghost's deal  --  free keys for publishing the evidence]
    -> ghost_deal_reaction

+ {restore_manifest_obtained and not ransom_decision_made and not hint_ransom_given} [Can you help me think through the ransom decision?]
    -> hint_ransom_decision

+ {ghost_deal_accepted and not ransom_decision_made} [I have Ghost's decryption keys  --  does that change things?]
    -> ghost_deal_recovery_advice

+ {cover_burned and insider_badge_id_found and not insider_identified} [I know whose badge SC-4471 is.]
    -> name_the_badge

+ {flag_ghost_log_submitted and not ideology_discussed} [What do we do about ENTROPY's cells?]
    -> discuss_ideology

+ {flag_database_submitted and not offline_keys_recovered and not ransom_decision_made and not pin_hint_plaque_given} [I need the offline backup keys]
    ~ entered_menu_in_crisis = bed2_crisis_live
    -> hint_pin_safe

+ {board_coverup_email_found and not board_email_discussed} [I found the board's cover-up email]
    -> board_email_reaction

+ {flag_ssh_submitted and not flag_proftpd_submitted and not hint_vm_given} [I need help with the ProFTPD exploitation.]
    -> hint_vm

+ {flag_ssh_submitted and not hint_encoding_given and not ransom_decision_made} [I need help with encoding and decoding.]
    ~ entered_menu_in_crisis = bed2_crisis_live
    -> hint_encoding

+ {cover_burned and not cover_restored and not reached_security_office and not cover_advice_given and not guard_knocked_out} [My booking's been pulled. What are my options?]
    -> cover_burned_advice

+ {cover_burned and not insider_advice_given and not insider_identified} [Who pulls a consultant's booking in the middle of a ransomware incident?]
    -> cover_burned_who

+ {ghost_contacted_player and not ghost_reaction_discussed and not flag_ghost_log_submitted} [Ghost just reached out to me]
    -> ghost_contact_reaction

+ {seen_wall_safe and not reeves_safe_opened and not flag_ghost_log_submitted and not insider_identified and not hint_wall_safe_given} [There's a keypad safe in Val's office. No code anywhere.]
    -> hint_wall_safe

+ {(lockpicking_guide_offered and not lockpicking_guide_hint_given) or (scanning_guide_offered and not scanning_guide_hint_given) or (ssh_guide_offered and not ssh_guide_hint_given) or (vulnerability_guide_offered and not vulnerability_guide_hint_given) or (scanning_exploitation_guide_offered and not scanning_exploitation_guide_hint_given) or (exploitation_guide_offered and not exploitation_guide_hint_given) or (privesc_guide_offered and not privesc_guide_hint_given) or (cyberchef_guide_offered and not cyberchef_guide_hint_given) or (infoleak_note_offered and not infoleak_note_hint_given)} [Send me a field guide.]
    -> field_guides

+ {dr_kim_met and not flag_ssh_submitted and not hint_lockpick_given and not keycard_held and not scanning_guide_offered} [Any tips for getting into the server room?]
    ~ entered_menu_in_crisis = bed2_crisis_live
    -> hint_lockpick

+ {dr_kim_met and not flag_ssh_submitted and not hint_password_given and (not keycard_held or not password_hints_found) and not gary_ko} [How do I get Gary to cooperate?]
    -> hint_password

+ {not dr_kim_met and not hint_start_given and not cover_burned and not flag_ssh_submitted} [Where do I start?]
    -> hint_start

+ [Remind me where we are.]
    -> general_advice

+ [I'm good for now]
    Copy that. I'm here, {player_name()}.
    #exit_conversation
    -> DONE

=== hint_boardroom_keypad ===
#speaker:agent_0x99
Kim's desk diary has the keypad code.
{pin_cracker_found:
    Or clamp the cracker on it.
}
-> support_hub

// Choices-only: the guides on offer and not yet sent.
=== field_guides ===
+ {lockpicking_guide_offered and not lockpicking_guide_hint_given} [The lockpicking guide.]
    -> request_lockpicking_guide
+ {scanning_guide_offered and not scanning_guide_hint_given} [The recon and network mapping guide.]
    -> request_scanning_guide
+ {ssh_guide_offered and not ssh_guide_hint_given} [The SSH access guide.]
    -> request_ssh_guide
+ {scanning_exploitation_guide_offered and not scanning_exploitation_guide_hint_given} [The scanning-to-exploitation guide.]
    -> request_scanning_exploitation_guide
+ {vulnerability_guide_offered and not vulnerability_guide_hint_given} [The vulnerability analysis guide.]
    -> request_vulnerability_guide
+ {exploitation_guide_offered and not exploitation_guide_hint_given} [The ProFTPD exploitation guide.]
    -> request_exploitation_guide
+ {privesc_guide_offered and not privesc_guide_hint_given} [The privilege escalation guide.]
    -> request_privesc_guide
+ {cyberchef_guide_offered and not cyberchef_guide_hint_given} [The CyberChef guide.]
    -> request_cyberchef_guide
+ {infoleak_note_offered and not infoleak_note_hint_given} [The note on the PIN oracle.]
    -> request_infoleak_note
+ [Not now.]
    -> support_hub

=== crisis_nudge ===
#speaker:agent_0x99
~ crisis_nudge_level = crisis_nudge_level + 1
{
- crisis_nudge_level == 1:
    {ghost_clinical_cut:
        Their line into the ward is cut, but the pump keeps the rate they set. Get to Bed 2.
    - else:
        Ghost says it's a pump on Ward 3. Look at which patient is getting worse, and which pump is still on the network.
    }
- crisis_nudge_level == 2:
    The ward keeps a device register at the nurses' station. It says which pump is on which bed.
- else:
    {ghost_clinical_cut:
        {ward_nurse_ko:
            With the network gone, each pump shows its real rate. Find the wrong one and pull its lead.
        - else:
            With the network gone, each pump shows its real rate. Find the wrong one and point Sister Doyle at it.
        }
    - else:
        Find the bed where the patient is getting worse. Off the network, that pump shows its real rate.
        Pull its network lead, or cut Ghost off where they get in, in IT.
    }
}
{crisis_nudge_level > 3:
    ~ crisis_nudge_level = 3
}
-> support_hub

=== bed4_help ===
#speaker:agent_0x99
Ward 3, Bed 4, Mr Pryce. His ventilator's out of sync and nothing carries the alarm to the desk.
There's a breathing bag clipped to the bed frame.
Breathe for him until a nurse can take over.
-> support_hub

// ===========================================
// COVER BURN SUPPORT
// The handler does not solve it for the player -- she lays out the routes
// and lets them choose which relationship to spend.
// ===========================================

=== cover_burned_advice ===
#speaker:agent_0x99
~ cover_advice_given = true

Right. This is recoverable.

Staff opened doors tonight because they believed your booking, and now they don't.

Get a member of staff to vouch for you, or a real hospital lanyard.
-> cover_burned_advice_choices

=== cover_burned_advice_choices ===
{cover_restored or reached_security_office:
    -> support_hub
}
+ [Give me the options.]
    Val Okonkwo on the main corridor has the only key to her office, and her office is the only way to the server room.
    Show her a real hospital lanyard.
    Gary has blank contractor passes, the ward keeps agency ones, and there was a spare in the handover room.
    Or get Bernie on reception to log a correction under her own staff number.
    Or give Val a reason. She is not an idiot, and she has her own suspicions about somebody in that building.
    Or pick her door while her back is turned. If she catches you at it, you will have made her point for her.
    -> support_hub

+ [And if none of them will help me?]
    Then you watch her beat, and you pick that door the moment she walks away from it.
    It costs you the one person on that corridor who might have backed you.
    {staff_lanyard_obtained: You already have a pass, though. Use it.|{gary_ko:The ward keeps agency passes. Start there.|I would start with IT. Gary has every reason to want you in that server room.}}
    -> support_hub

+ [Understood. I'll sort it.]
    Good. Quickly, please.
    -> support_hub

=== cover_burned_who ===
#speaker:agent_0x99
{insider_advice_given and insider_identified:
    -> support_hub
}
~ insider_advice_given = true

// R4 m8: the "someone inside made that call" recap lines are cut (told at the booking warning already); this answers the question once with the new fact.
That call needed someone who knew you were here, knew your booking was informal, and knew the procedures.

+ [So I'm looking for staff, not an intruder.]
    You're looking for somebody with standing. Someone the night staff wave through without asking.
    They did it because you were about to reach something. Who on nights knew you were heading for the server room?
    {not (val_met or val_challenged) and not guard_knocked_out:
        Ask Val.
    }
    -> support_hub

+ [Noted. I'll keep pulling.]
    -> support_hub

// ===========================================
// GHOST REACTIONS
// ===========================================

=== ghost_contact_reaction ===
#speaker:agent_0x99
~ ghost_reaction_discussed = true

Ghost's watching the network. They've been on it since before you arrived.

They can see which doors you've opened, and they want you to know it.

Mostly that's pressure. Don't assume it's all they can do.

+ [Ghost seems to think they're justified]
    They say so. What Ghost wants is this hospital made an example, so the next one pays the day the note lands.
    Ghost's right about the board.
    Their logic is their problem. Your job is the patients.
    -> support_hub

+ [Understood. Staying focused.]
    -> support_hub

=== ghost_deal_reaction ===
#speaker:agent_0x99
~ ghost_deal_discussed = true

You made a deal with Ghost. Free keys and no ransom, and in exchange you publish the board's negligence.

#speaker:narrator
Narrator: A pause.

#speaker:agent_0x99
Ghost gets exactly what they wanted, and you do the publishing.

You still make the final choice at that relay.

+ [Is it wrong to have taken it?]
    I don't know. You took an extortionist's keys to save lives, and kept the money off them.
    The ethics depend entirely on what you do at the comms relay. Don't let Ghost own that decision.
    -> support_hub

+ [I'm going to honour it]
    Then publish everything. Make it count.
    -> support_hub

+ [I might not honour it]
    That's your call. Ghost will notice.
    -> support_hub

=== board_email_reaction ===
#speaker:agent_0x99
~ board_email_discussed = true


That email will matter at the comms relay.

+ [This changes how I see the exposure decision]
    It should. Publishing just the budget decisions is one thing. Publishing the cover-up is another.
    The hospital made two distinct failures. You'll decide which gets the full public record.
    -> support_hub

+ [Gary had no idea the board was planning this]
    Probably not. He warned them in good faith.
    If you want his name cleared in public, the comms relay is where you do it.
    -> support_hub

+ [Noted]
    -> support_hub

// ===========================================
// CONTEXTUAL HINTS
// ===========================================

=== hint_start ===
#speaker:agent_0x99
{dr_kim_met or cover_burned or flag_ssh_submitted:
    -> support_hub
}
~ hint_start_given = true

Front desk, then through the ward to the offices.

Dr Kim's office is north of the handover room if you need her backing.

+ [What about Gary Whitlock?]
    IT administrator. Off the night handover room, behind that override lock.
    He asked seven times for the money to replace the backup server and got told to stop escalating.
    He's furious, and he holds the only working credential in the building.
    -> support_hub

+ [Understood]
    -> support_hub

=== hint_lockpick ===
#speaker:agent_0x99
{hint_lockpick_given and flag_ssh_submitted:
    -> support_hub
}
// Entry-only: a call left open here is sent to the hub when the strike starts, so its
// topics are one tap away. Every answer below leaves for the hub, so it never re-runs.
{bed2_crisis_live and not entered_menu_in_crisis:
    -> support_hub
}
~ hint_lockpick_given = true

The server room is the one door in that hospital where picks and charm are both useless.

RFID, on a standalone offline controller. That's why it still works.
It only takes a card that already exists, and no new card can be issued, because the machine that issues them is encrypted.

Gary has one. That's the entire route.
Get it from him, or take it off him. There's no other way past that reader.

+ [And the IT department door itself?]
    Standard pin tumbler on a mechanical override. Reception has the key, and your picks will do it if she won't.
    The security office is the same kind of lock, and Val Okonkwo walks the corridor in front of it.
    Pick that one with her watching and you will be explaining yourself.
    -> support_hub

+ {not gary_ko} [What if Gary won't play?]
    Then give him a reason. He has a locked filing cabinet in there full of the warnings nobody read.
    Put one of those in front of him and you stop being another person who wants something from him.
    -> support_hub

+ [Got it]
    -> support_hub

=== hint_password ===
#speaker:agent_0x99
{flag_ssh_submitted:
    -> support_hub
}
~ hint_password_given = true

Gary has spent six months being treated as an overhead. Don't be the fifth person tonight to walk in and treat him as one.

He does not want sympathy, he wants somebody to acknowledge he was right in writing. Give him that and he'll open every drawer he owns.

And whatever you do, don't ask how he let this happen. He'll hand you the card and be no further use.

+ [What am I actually after from him?]
    The server room card, and the shared admin login for the backup box. Gary knows where its password is written down.
    -> support_hub

+ [Understood]
    -> support_hub

=== hint_vm ===
#speaker:agent_0x99
{flag_proftpd_submitted:
    -> support_hub
}
~ hint_vm_given = true

The ProFTPD 1.3.3c backdoor. Remote code execution via a backdoor planted in the source code itself.

A clean release shipped days later, in 2010. Their backup appliance was built from the poisoned one, and the vendor won't patch it. Your target.

The exploit gets you root on the backup server. Ghost's Deployment Log is in there.

+ [How many flags am I after?]
    Four flags on that box. One is in its public files, no login needed. Gary's login gets the next.
    The last two are Ghost's own logs, and only root can read them.
    The first three flags go in at the drop-site. The fourth is the code for Ghost's lockbox in the rack.
    -> support_hub

+ [Got it]
    -> support_hub

=== request_lockpicking_guide ===
#speaker:agent_0x99
~ lockpicking_guide_hint_given = true
#set_global:lockpicking_guide_hint_given:true
#give_item:lab-workstation:m02_lockpicking_field_guide

Lockpicking guide uploaded to your terminal.

Light tension, find the binding pin, set it, repeat. Read the lock by feel -- don't force it.

+ [Received]
    Quiet and patient gets you through any of those doors. Go.
    -> support_hub

=== request_cyberchef_guide ===
#speaker:agent_0x99
~ cyberchef_guide_hint_given = true
#give_item:lab-workstation:m02_cyberchef_field_guide

CyberChef guide's on your terminal.

Look at the shape before you reach for a tool. Letters swapped but word lengths kept is a rotation.
A long run of letters, digits and the odd equals sign at the end is Base64. Pairs of 0-9 and a-f are hex.

+ [Received]
    And remember it's encoding, not encryption. Anybody can undo it, which is why finding it matters.
    -> support_hub

// ===========================================
// NAMING THE BADGE (pass 4)
// The player makes the deduction; HaX only pushes back on a wrong name. Choices
// sit in their own knot so a phone re-navigation replays no text, and it re-checks
// insider_identified because the player can also name him to his face.
// ===========================================

=== name_the_badge ===
#speaker:agent_0x99
{insider_identified:
    -> support_hub
}
Go on. Whose is it?
-> name_the_badge_choices

// Round 2/3 (re-review M1): plain names, the right one not first, and every name
// goes through the same reason step, so picking a name gives nothing away. Wrong
// names and wrong reasons get pushback and cost nothing. named_suspect is local.
=== name_the_badge_choices ===
{insider_identified:
    -> support_hub
}
+ [Val Okonkwo.]
    ~ named_suspect = "val"
    -> badge_reason
+ [Gary Whitlock.]
    ~ named_suspect = "gary"
    -> badge_reason
+ [Dr Kim.]
    ~ named_suspect = "kim"
    -> badge_reason
// Round 1 (D7): only once the player has met or heard of him.
+ {reeves_known} [Graham Reeves.]
    ~ named_suspect = "reeves"
    -> badge_reason
+ [I'm not sure yet.]
    -> doors_nudge ->
    -> support_hub

=== badge_reason ===
#speaker:agent_0x99
{insider_identified:
    -> support_hub
}
{named_suspect == "val":Val|}{named_suspect == "gary":Gary|}{named_suspect == "reeves":Reeves|}{named_suspect == "kim":Kim|}. Show me how you got there.
-> badge_reason_choices

=== badge_reason_choices ===
{insider_identified:
    -> support_hub
}
+ {read_night_rota or val_named_reeves} [They're on nobody's rota.]
    {named_suspect == "reeves":
        That makes him odd. It doesn't make him SC-4471. What ties the badge to him?
    - else:
        That's not evidence either way. What ties the badge to anyone?
    }
    -> badge_reason_choices
+ [They had the access and the motive.]
    So did half the building tonight. What ties that badge to one person?
    -> badge_reason_choices
+ {read_handover_board} [The drill ran on a security override, and they're security.]
    {named_suspect == "val" or named_suspect == "reeves":
        Two people in that building call themselves security tonight. Which one carries 4471?
    - else:
        They aren't security. Try again.
    }
    -> name_the_badge_choices
+ {read_night_rota and named_suspect == "val"} [Her rota number isn't 4471.]
    Then you've just cleared her. Who's left?
    -> name_the_badge_choices
+ {inspected_asset_post} [The badge in Ghost's log is the one on the boardroom post log.]
    {named_suspect == "reeves":
        -> badge_named_reeves
    }
    That's the boardroom post. Is it theirs? Who stands it?
    -> name_the_badge_choices
+ [I'll come back with proof.]
    Do. A post log beats a hunch.
    -> support_hub

=== badge_named_reeves ===
#speaker:agent_0x99
~ insider_identified = true
#set_global:insider_identified:true
#complete_task:unmask_identify
That's how I read it.
{read_night_rota or val_named_reeves:
    Badge SC-4471, the boardroom comms post, a man on nobody's rota. And an internal phone pulled your booking. {night_security_supervisor_ko:There's one beside him.|He's stood next to one.}
- else:
    Badge SC-4471, the boardroom comms post. And an internal phone pulled your booking. {night_security_supervisor_ko:There's one beside him.|He's stood next to one.}
}
{
- night_security_supervisor_ko:
    He's out cold, so he'll keep.{ransom_decision_made and not relay_decision_sent: The comms relay's next.}
- else:
    He's still there. {ransom_decision_made and not relay_decision_sent:Talk to him, or go straight to the relay. Your call.|Your call how you handle him.}
}
-> support_hub

=== request_ssh_guide ===
#speaker:agent_0x99
~ ssh_guide_hint_given = true
#give_item:lab-workstation:m02_ssh_bruteforce_field_guide

SSH access and bruteforce guide sent.

Confirm the port's open, test a sensible username against a focused wordlist with Hydra, then connect. Foothold first, exploitation after.

+ [Got it]
    Start small on the wordlist and expand only if you need to. Move.
    -> support_hub

=== request_privesc_guide ===
#speaker:agent_0x99
~ privesc_guide_hint_given = true
#give_item:lab-workstation:m02_privilege_escalation_field_guide

Privilege escalation guide uploaded.

Gary's login won't take you to root. Look for another weak service on that server, then read only the files you need.

+ [Understood]
    Least intrusive path that works. Don't kick down doors you can walk through.
    -> support_hub

=== request_infoleak_note ===
#speaker:agent_0x99
~ infoleak_note_hint_given = true
#give_item:lab-workstation:m02_infoleak_field_note

Field note's on your terminal.

Clamp the cracker on and read the lights. Greens are the right digit in the right slot, ambers the right digit in the wrong slot.
Each guess, the lights rule out combinations. Four or five rows and the code has nowhere to hide.

Take the lesson past one safe. Any system that tells an attacker how close they got is leaking. A wrong answer should say only "wrong".

+ [Received]
    Their own tool. Go.
    -> support_hub

=== request_scanning_guide ===
#speaker:agent_0x99
~ scanning_guide_hint_given = true
#give_item:lab-workstation:m02_scanning_field_guide

Uploading the recon guide now.

Use it to find what's alive on that network and what the backup server's running. Then decide how you go in.

+ [Received]
    Good. Map first, then move.
    -> support_hub

=== request_vulnerability_guide ===
#speaker:agent_0x99
~ vulnerability_guide_hint_given = true
#give_item:lab-workstation:m02_vulnerability_field_guide

Sending vulnerability analysis guide.

You're in. This one helps you work out which of those services will actually give.

+ [Got it]
    Go for what's open now. Ignore the noise.
    -> support_hub

=== request_scanning_exploitation_guide ===
#speaker:agent_0x99
~ scanning_exploitation_guide_hint_given = true
#give_item:lab-workstation:m02_scanning_exploitation_field_guide

Scanning and exploitation guide uploaded.

It runs the whole chain. Nmap fingerprint, research the vulnerability, feed the scan into Metasploit, set the exploit and payload, validate the shell.
Work it top to bottom and you won't miss a step.

+ [Got it.]
    Scan first, match the version exactly, and don't improvise until you've got a stable session.
    -> support_hub

=== request_exploitation_guide ===
#speaker:agent_0x99
~ exploitation_guide_hint_given = true
#give_item:lab-workstation:m02_exploitation_field_guide

ProFTPD exploitation workflow uploaded.

Module, payload, listener, and what to check once you're in. It's all there.

+ [Got it.]
    Adapt it to whatever the box gives you.
    -> support_hub

=== hint_encoding ===
#speaker:agent_0x99
{bed2_crisis_live and not entered_menu_in_crisis:
    -> support_hub
}
~ hint_encoding_given = true

Encoding isn't encryption.

Encoding -- Base64, ROT13, hex -- transforms data for storage or transit. No secret key. Reversible by anyone with the right tool.

Encryption requires a key. Without it, the data is meaningless.

ENTROPY uses encoding for obfuscation and encryption for actual security. When you find something encoded, use CyberChef.

+ [How do I use CyberChef for Base64?]
    Workstation in the server room. Open CyberChef, drag "From Base64" into the recipe, paste your text. Instant decode.
    For ROT13, same process -- drag the ROT13 operation in.
    -> support_hub

+ [Understood]
    -> support_hub

=== hint_wall_safe ===
#speaker:agent_0x99
~ hint_wall_safe_given = true
{pin_cracker_found:
    You're already carrying the answer. Clamp the cracker on, read the lights, close in.
- else:
    No code on file. There's a PIN cracker behind the server rack. Pick the case's lock and take it to the safe in Val's office.
}
-> support_hub

=== hint_pin_safe ===
#speaker:agent_0x99
{hint_pin_given:
    // R4 m8: a repeat is one line and a pointer to the same clue; the ladder below still holds the steps not yet asked for.
    Same as before: the safe in the emergency store, far end of Ward 3. Four digits, a number that means something to the hospital.
    -> hint_pin_safe_choices
}
~ hint_pin_given = true

#set_global:escrow_safe_known:true
Gary's backup procedures put the offline keys in a PIN safe. The emergency store, far end of Ward 3.

Four digits, and the code isn't in his procedures. It'll be a number that means something to the hospital.
-> hint_pin_safe_choices

=== hint_pin_safe_choices ===
{offline_keys_recovered or ransom_decision_made:
    -> support_hub
}
{bed2_crisis_live and not entered_menu_in_crisis:
    -> support_hub
}
-> ladder

// The answers loop here, below the guards, so an answer never re-runs them.
= ladder
+ {not pin_hint_narrowed} [Narrow it down for me.]
    ~ pin_hint_narrowed = true
    Probably a year. Look at what the hospital puts up on its walls.
    -> ladder
+ {pin_hint_narrowed} [Just tell me where.]
    ~ pin_hint_plaque_given = true
    The founding plaque by the main doors in reception. Try the year on it.
    -> ladder
+ [I've already found a clue]
    Then try it.
    -> support_hub
+ [What if I can't find the PIN?]
    {pin_cracker_found:
        Then use the PIN cracker you're carrying. Clamp it on the safe and read the lights.
    - else:
        Then the other way. There's a sealed case behind the rack in the server room. Not hospital kit, no key for it anywhere.
        Pick the latch; your picks will do it. Whoever left it there wanted that safe as badly as you do.
    }
    -> support_hub
+ [Got it]
    -> support_hub

=== hint_ransom_decision ===
#speaker:agent_0x99
~ hint_ransom_given = true

{offline_keys_recovered and ghost_key_material_obtained:
    You have both key sets. Recovery without paying is on the table.
- else:
    {offline_keys_recovered:
        You have the offline keys. That's eight hours to the wards on its own. Ghost's key drive from the lockbox would make it four.
    - else:
        {ghost_deal_accepted:
            The console will take Ghost's keys or a payment. The offline keys would give you a route that owes Ghost nothing.
        - else:
            Right now the console takes a restore manifest and a ransom payment, and that's all.
            The offline keys in the emergency store safe are what give you a choice.
        }
    }
}

{lore_ghosts_manifesto_found:Ignore the casualty figures in Ghost's paper manifesto. }The Hospital Recovery Console in the server room prints expected deaths for every route.

They're estimates, and tonight they're the best figures anyone has.

Paying is faster, and it pays them. Doing it yourself is slower, and it doesn't.
-> hint_ransom_decision_choices

=== hint_ransom_decision_choices ===
{ransom_decision_made:
    -> support_hub
}
+ [What would you choose?]
    I'm not going to answer that.
    What I'll say: don't let Ghost's framing decide it for you. They designed this dilemma. Don't let them own your answer.
    -> support_hub

+ {not ghost_deal_accepted} [Is there a third option?]
    {ghost_deal_refused:
        Ghost offered free keys and you turned them down. Go by what the console lists.
        -> support_hub
    }
    {ghost_offer_made:
        Ghost offered you one: free keys, in exchange for publishing the evidence.
        Fast, and they get no money. But the keys stay Ghost's, and whatever they unlock, Ghost can reach again.
        Your call.
        -> support_hub
    }
    Only what the Recovery Console lists. The more keys you bring it, the more routes it offers.
    -> support_hub

+ [I'll make the call]
    Good. Recovery console in the server room. Take the decision you can live with.
    -> support_hub

=== ghost_deal_recovery_advice ===
#speaker:agent_0x99

If Ghost's free keys are real, that's fast: no ransom, no ENTROPY funding, recovery inside the hour.

The cost is twofold. You publish the evidence at the comms relay.
And the keys are Ghost's, so whatever they unlock, Ghost can reach again. We'd be weeks getting them out of that network.

-> ghost_deal_recovery_advice_choices

=== ghost_deal_recovery_advice_choices ===
{ransom_decision_made:
    -> support_hub
}
+ [The keys are real  --  Ghost transmitted them]
    Then use them. What you send from the boardroom afterwards is still your decision.
    -> support_hub

+ [I haven't decided what to do with Ghost's deal yet]
    Then decide before you touch the Recovery Console. Don't go in uncertain.
    -> support_hub

=== discuss_ideology ===
#speaker:agent_0x99
~ ideology_discussed = true

{lore_ghosts_manifesto_found:
    You've read Ghost's calculations. They projected deaths before the operation started and proceeded anyway.
- else:
    Ghost's own papers projected deaths before the operation started, and they went ahead anyway.
}

This is what ENTROPY looks like in every cell we've uncovered. They want paying, and they call it a cause.

+ [How do you fight that?]
    Evidence and consequences. We take the money out of it.
    -> support_hub

+ [Ghost is right about the board, though]
    I know. Institutional negligence is real. The board's decisions were genuinely bad.
    The diagnosis is accurate. The question is whether you can count deaths as acceptable costs, carry on, and still be the good guys.
    Ghost decided they could. That's why we're here.
    -> support_hub

+ [Understood. Staying focused.]
    -> support_hub

=== hint_press_terminal ===
#speaker:agent_0x99

{relay_closed and not mission_complete:
    The relay's closed. Head back through the boardroom and we'll wrap this up.
    -> support_hub
}
{relay_decision_sent and not relay_closed:
    The relay's still open. Go back to the boardroom and close it. That ends the night.
    -> support_hub
}
// The relay refuses until flags 2 and 4 are in, so what is left starts there.
{not flag_ghost_log_submitted:
    Ghost's operational log. Its code opens the lockbox in the rack. Then the boardroom's comms relay, and that's the last step.
    #set_global:log_pointer_moot:true
    -> support_hub
}
{not flag_proftpd_submitted:
    Ghost's Deployment Log is still unfiled. Submit it at the drop-site. Then the boardroom's comms relay, and that's the last step.
    -> support_hub
}
// Naming the badge is still an open task on the player's list: say so before the relay.
{insider_badge_id_found and not insider_identified:
    {in_conference_room:
        SC-4471's post is in there with you. Put a name to it, then use the emergency comms relay.
    - else:
        {inspected_asset_post:
            You've read the boardroom post log. Put a name to SC-4471. Then the emergency comms relay, in the boardroom.
        - else:
            The boardroom next. SC-4471's post is in there: put a name to it. Then the emergency comms relay.
        }
    }
- else:
    {in_conference_room:
        The emergency comms relay, in there with you.
    - else:
        Boardroom. The emergency comms relay.
    }
}

The board liability email. Gary's six months of warnings. The full budget record.

Send, and the other trusts and the press have it tonight. Don't, and it stays inside the hospital.

That's the last decision tonight.
-> hint_press_terminal_choices

=== hint_press_terminal_choices ===
{mission_complete:
    -> support_hub
}
+ [What's the right choice here?]
    Publishing clears Gary and warns the other trusts. It's also the headline Ghost wants. Staying quiet denies Ghost that, and the board buries it.
    I'm not going to tell you which is right.
    -> support_hub

+ {ghost_deal_accepted and ghost_keys_used} [I agreed to publish as part of Ghost's deal]
    Then the only question is whether you honour it.
    -> support_hub

+ [{in_conference_room:Got it.|Got it. Boardroom.}]
    -> support_hub

// ===========================================
// GENERAL ADVICE (state-aware fallback)
// ===========================================

// Playtest loop round 1 (A10): graded nudges for a stuck player. Never names him.
// Tier from what the player has read; second and later asks are more specific.
=== doors_nudge ===
~ temp tier = 5
{
// Ghost's Deployment Log (flag 2) tells the drill story too, so the board is no longer the next step.
- not insider_badge_id_found and not read_handover_board and not flag_proftpd_submitted:
    ~ tier = 1
- not insider_badge_id_found:
    ~ tier = 2
- not read_night_rota and not inspected_asset_post:
    ~ tier = 3
- not inspected_asset_post:
    ~ tier = 4
- not reeves_known:
    ~ tier = 6
}
{tier != doors_tier:
    ~ doors_tier = tier
    ~ doors_asks = 0
}
~ doors_asks = doors_asks + 1
{
- tier == 1:
    {doors_asks > 1:Read the board in the handover room. Friday's entry is the drill.|Those doors opened in an unscheduled fire drill. The handover room board logs drills.}
- tier == 2:
    {doors_asks > 1:Ghost's operational log names the badge. Get it off the backup server.|{val_named_reeves:Val's named a man on nights who's on nobody's rota.|{guard_knocked_out:A security override held those doors. {read_night_rota:You've read the night rota. Go by what it says.|The night rota's in the security office.}|A security override held those doors. Ask Val who's been on nights.}}}
- tier == 3:
    {doors_asks > 1:The boardroom post keeps a log, badge number and all.|SC-4471. Security keeps a rota, and every post keeps a log.}
- tier == 4:
    {doors_asks > 1 and not in_conference_room:
        ~ keypad_hint_pointed = true
    }
    {doors_asks > 1:Every post keeps a log. {in_conference_room:The boardroom's is in there with you.|The boardroom is a post too. Kim's desk diary has the keypad code.}|The rota accounts for Val and her number. It isn't 4471.}
- tier == 6:
    {doors_asks > 1:The night rota's in the security office.{not night_security_supervisor_ko: Or go and ask the man on the post.}|You've read Ghost's log and the post log. What you haven't got is a name for whoever stands that post.}
- else:
    {doors_asks > 1:Same badge. Who stands the boardroom post all night?|Put the badge number from Ghost's log next to the boardroom post log.}
}
->->

=== general_advice ===
#speaker:agent_0x99

{bed2_crisis_live:
    {
    - bed2_pump_isolated:
        Bed 2's pump is out of Ghost's hands.{not ward_nurse_ko: Doyle's resetting it now.}
    - ghost_clinical_cut:
        Ward 3 first. Ghost's line is cut but the pump still has their rate. Get to Bed 2.
    - else:
        Ward 3 first. Ghost has a pump there and the clock is running. Start at the nurses' station.
    }
    -> support_hub
}
{slow_path_window_open and not bed4_manually_stabilised and not patient_bed4_deceased:
    Bed 4 is alarming and nobody's coming for him. Ward 3, now. Talk to Mr Pryce and bag him by hand.
    -> support_hub
}
// Round 3 (struggle M4): after a fight Val won't talk; say what's left.
{attacked_guard and not guard_knocked_out and not reached_security_office:
    Val won't deal with you now. Pick her office door while she's walking away from it. That's still the way to the server room.
    -> support_hub
}
{cover_burned and not reached_security_office and not cover_restored:
    {guard_knocked_out:
        Val's out cold. Get through her office door yourself. The server room's behind it.
    - else:
        One thing at a time. Get past Val and through her office to the server room. Everything else can wait.
    }
    // Round 2 confirmation (F1): say where, once the card's in hand.
    {keycard_held and not guard_knocked_out: Her Security Office is at the west end of the main corridor. The server-room door is inside it.}
    -> support_hub
}
{cover_burned and not reached_security_office and cover_restored and not val_opened_office:
    {guard_knocked_out:
        Val's out cold. Get through her office door yourself. The server room's behind it.
    - else:
        Bernie's word is on the log. Val will have heard. Ask her to open her office.
    }
    -> support_hub
}
// Round 2 (BS1/CF-G, F1): with the card in hand, say where the door is. Ahead of the
// insider nudge, so it isn't shadowed.
{keycard_held and not scanning_guide_offered and not flag_ssh_submitted:
    Server room's through Val's Security Office, west end of the main corridor. Gary's card opens the door at the back.
    -> support_hub
}
// Once the recovery is decided and Ghost's log is still unfiled, the lockbox comes first and gives the badge: one place to go.
// With the badge in hand the restore choice comes first, and after it the lines at the end of this knot name the step.
// The graded hints stay under "I'm not sure yet." for a player who wants the badge sooner.
// From the server room on, the server step below is the one answer (one next step).
{cover_burned and not scanning_guide_offered and not insider_identified and not mission_complete and not relay_decision_sent and not flag_ghost_log_submitted and not ransom_decision_made:
    -> doors_nudge ->
}
{scanning_guide_offered and not field_kit_connected and not flag_ssh_submitted:
    The spare port's on the back wall. Nothing else in the building reaches the backup server.
    -> support_hub
}
{scanning_guide_offered and not flag_ssh_submitted:
    You're in the server room. Map the backup server from the Kali console, then get an SSH session with Gary's shared credential.
    The first three flags go in at the drop-site. The fourth is the code for Ghost's lockbox in the rack.
    -> support_hub
}
{flag_ghost_log_submitted and not flag_proftpd_submitted:
    Ghost's Deployment Log is still unfiled. Submit it at the drop-site.
    Without it the incident record stays incomplete.
    -> support_hub
}
// MI3: Gary knocked out drops his card where he fell, so nobody is left to win over.
{gary_ko and not keycard_held and not flag_ssh_submitted and not ransom_decision_made:
    Gary's out cold. His keycard will be on the floor where he fell. Pick it up.
    -> support_hub
}
{not dr_kim_met and not keycard_held and not flag_ssh_submitted and not ransom_decision_made:
    Gary in IT holds the only server-room keycard. Get it from him.
    -> support_hub
}
{dr_kim_met and not flag_ssh_submitted:
    Gary is your route to the server room. Win him over and you get his keycard, his password list and his cabinet.
    -> support_hub
}
{flag_ssh_submitted and not restore_manifest_obtained:
    {offline_keys_recovered:
        You have the offline keys. Now get the restore point from the backup catalogue on that server. The console won't restore without one.
    - else:
        Two tracks. Keep working the backup server. The backup catalogue on it names the restore point the console needs, and it won't restore without one.
        And the safe in the emergency store has the offline keys. You want both to recover on your own.
    }
    -> support_hub
}
{restore_manifest_obtained and not ransom_decision_made and not offline_keys_recovered and flag_ghost_log_submitted and not ghost_key_material_obtained:
    Ghost's key drive first, from the server room lockbox. Then the offline keys, in the emergency store safe. With both, wards back in four hours.
    -> support_hub
}
{restore_manifest_obtained and not ransom_decision_made and not offline_keys_recovered:
    {ghost_deal_accepted:
        The console has its restore point. The offline keys in the emergency store safe would give you a route that owes Ghost nothing.
    - else:
        The console has its restore point. The offline keys in the emergency store safe stop the ransom being your only way through.
    }
    {flag_ssh_submitted and flag_proftpd_submitted and flag_database_submitted and not flag_ghost_log_submitted: Next is Ghost's operational log, still on that server. It's the last flag, and it holds the code for the lockbox in the rack.}
    -> support_hub
}
{restore_manifest_obtained and not ransom_decision_made and offline_keys_recovered and not ghost_key_material_obtained and not flag_ghost_log_submitted:
    Offline keys plus manifest: eight hours to the wards. Ghost's key drive makes it four. It's in the lockbox. The code is in Ghost's log.
    -> support_hub
}
{restore_manifest_obtained and not ransom_decision_made and offline_keys_recovered and not ghost_key_material_obtained and flag_ghost_log_submitted:
    The lockbox is open. The key drive inside cuts the restore to four hours.
    -> support_hub
}
{restore_manifest_obtained and not ransom_decision_made and offline_keys_recovered:
    You have what the console needs to restore without paying. Recovery console in the server room.
    Take the decision you can live with. But remember the clock.
    -> support_hub
}
{relay_closed and not mission_complete:
    The relay's closed. Head back through the boardroom and we'll wrap this up.
    -> support_hub
}
{ransom_decision_made and relay_decision_sent and not relay_closed:
    The relay's still open. Go back to the boardroom and close it. That ends the night.
    -> support_hub
}
{ransom_decision_made and not flag_ghost_log_submitted:
    Ghost's operational log. Its code opens the lockbox in the rack. Then the boardroom's comms relay, and that's the last step.
    #set_global:log_pointer_moot:true
    -> support_hub
}
// The badge is still to be named: the same order as "what's left?". His post is in the boardroom.
{ransom_decision_made:
    {insider_badge_id_found and not insider_identified:
        {in_conference_room:
            SC-4471's post is in there with you. Put a name to it, then use the emergency comms relay.
        - else:
            {inspected_asset_post:
                You've read the boardroom post log. Put a name to SC-4471. Then the emergency comms relay, in the boardroom.
            - else:
                The boardroom next. SC-4471's post is in there: put a name to it. Then the emergency comms relay.
            }
        }
    - else:
        {in_conference_room:
            The emergency comms relay, in there with you. That's the last step.
        - else:
            Boardroom. The comms relay. That's the last step.
        }
    }
    #set_global:relay_pointer_moot:true
    {not found_boardroom_code and not in_conference_room and not inspected_asset_post:
        {keypad_hint_pointed or keypad_nudge_sent:
            Kim's desk diary has the keypad code.
        - else:
            ~ keypad_hint_pointed = true
            The boardroom's on a keypad. Somebody senior will have written the code down.
        }
        {pin_cracker_found:
            Or clamp the cracker on it.
        }
    }
    -> support_hub
}
You know what you're doing. Go.
-> support_hub
