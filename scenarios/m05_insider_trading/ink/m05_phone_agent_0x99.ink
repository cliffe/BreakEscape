// ===========================================
// PHONE NPC: Agent HaX (handler support)
// Mission 5: Insider Trading
// Remote support, field guides, KO relays, moral sounding board
//
// PASS 2: never reaches DONE (lesson 21). Every exit is
// #exit_conversation followed by -> support_hub.
// Speaker id stays agent_0x99 (the NPC id); the display name is Agent HaX,
// as in m02, m03, m04 and m06.
// PASS 4 (dialogue): HaX's own lines carry no prefix (phone convention).
//
// PASS 5 (alignment round 1, A2/A4/A6): the hub is rebuilt to m04's
// standard. "Where do I stand?" (report_progress) names the next step from
// what is done, whatever route got there, with the who-case as an aside
// until he is named. The five guide offers are one "Send me a field guide."
// choice. Once the fate is set the player sweeps the vault and calls in
// ("I'm done here. Call me." -> extract_call -> extract_go sets
// mission_complete, which opens the debrief). The Owen-KO relay no longer
// hands over Torres' office card before anyone suspects him.
// ===========================================

VAR first_contact = true // ink-local; the engine saves ink locals, so it survives a page reload. first_call also checks the night (A6)

// Engine-written call variables (phone calls plan 2.11); topic_architect reads them.
VAR call_answer_seconds = 0
VAR call_is_callback = false

// ---- Mission state (synced from globalVars when the call opens) ----
VAR player_name = "Agent 0x00"
VAR found_pamphlet = false
VAR found_medical_bills = false
VAR found_torres_journal = false
VAR found_vetting_file = false
VAR case_completed_with_patricia = false // Synced scenario global (R5 M1): skips HaX's 'call her' text once Torres is named
VAR found_stand_down_email = false // Synced scenario global: the CEO's stand-down email is in the notes
VAR found_manifest = false
VAR found_upload_schedule = false
VAR found_pipeline_list = false
VAR patricia_ko = false
VAR office_ok_said = false // local: HaX has already said Owen can have the spare for his office
VAR patricia_authorised_office = false // Synced scenario global: Owen may hand over Torres' office spare; also set by Patricia (m05_phone_patricia, m05_npc_patricia_morgan)
VAR torres_ko = false
VAR final_choice = "" // Synced scenario global: Torres' fate; also set by m05_torres_confrontation
VAR torres_arrested = false // Synced scenario global: Torres is in police custody; also set by m05_torres_confrontation
VAR architect_approval_confirmed = false
VAR recruiter_contacted_player = false
VAR flag1_submitted = false
VAR flag2_submitted = false
VAR flag3_submitted = false
VAR flag4_submitted = false
VAR torres_identified = false // Synced scenario global: Torres named on motive and exfil; also set by Patricia (m05_phone_patricia, m05_npc_patricia_morgan)
VAR patricia_authorised_server = false // Synced scenario global: Owen may give out the server-room password; also set by Patricia (m05_phone_patricia, m05_npc_patricia_morgan)
VAR server_door_seen = false
VAR server_password_obtained = false
VAR vault_reader_seen = false
VAR in_vault = false // Synced scenario global: the player is in the data centre now; read only
VAR owen_ko = false
VAR office_card_obtained = false
VAR torres_print_collected = false
VAR torres_suspected = false // Synced scenario global: enough on Torres to search his office; also set by Patricia (m05_phone_patricia, m05_npc_patricia_morgan) and the case_motive/case_exfil mappings
VAR found_door_log = false
VAR heard_tin_story = false // Synced scenario global (round 2, 2026-10-17): Lisa told the tin story without a name; set by m05_npc_lisa_park
VAR torres_strain_heard = false // Synced scenario global (S4, new): the player has heard David is under strain at home
VAR found_ashworth_notice = false // Synced scenario global (D136 a): Ben Ashworth's final-demand notice has been read
VAR ashworth_named = false // Synced scenario global (D136 a): Ben Ashworth was named to HaX or Patricia, with or without the log; also set by Patricia (m05_npc_patricia_morgan, m05_phone_patricia)
VAR found_ashworth_vetting = false // Synced scenario global (D136 a): Ben Ashworth's vetting folder is in the notes
VAR found_halloran_vetting = false // Synced scenario global (fixes round 3, 2026-10-17): Halloran's vetting file is in the notes; set by its onRead
VAR files_hint_given = false // Fixes round 3 (2026-10-17): local; the gentle vetting-files rung has been given, so the next ask may give "One file fits"
VAR hax_proof_given = false // Fixes round 3 (2026-10-17): local; the front-door reason completed the proof in hax_log_reason_right, so hax_case_why's right answer is the naming
VAR found_halloran_alibi = false
VAR halloran_questioned = false
VAR halloran_accused = false // Synced scenario global: Halloran suspended on the player's word; also set by Patricia (m05_phone_patricia, m05_npc_patricia_morgan)
VAR found_incident_log = false
VAR door_log_reasoned = false // Synced scenario global: the player has read the badge-log pattern; also set by Patricia (m05_phone_patricia, m05_npc_patricia_morgan)
// PASS 5 (A2/A4/A6)
VAR mission_complete = false // Synced scenario global: set by extract_go (the call-in); opens the debrief
VAR server_room_entered = false
VAR server_hallway_entered = false // Synced scenario global (m05 lift C11): the player has entered the server hallway; set by a room_entered mapping
VAR flag1_nudged = false // Synced scenario global (m05 lift C9): HaX has already said once that flag 1 is still out; set only inside the flag-1 status arms
VAR portal_login_found = false // Synced scenario global (2026-11-10): the portal login card has been read
VAR server_badge_obtained = false
VAR patricia_phone_available = false
VAR door_log_held = false
// Server trust S9: the engine sets has_<item type> true while HaX still holds an item of that type
// (phone-chat-conversation.js syncItemsToInk). The relays are gated on the KO record on the server, so a refused or
// lost give leaves the item with HaX; the hub re-offers it below. The obtained/held globals come from the pickup.
VAR has_keycard = false
VAR has_notes = false
VAR has_id_badge = false
VAR relay_pass_received = false // Synced scenario global: set by the pickup of HaX's relayed contractor pass (S9)
VAR owen_office_card_relayed = false // Synced scenario global: HaX has pushed Owen's office spare (set here only)
VAR exposure_call_heard = false // Local (S6): the exposure call has been heard, so a ring-back does not replay it
VAR recruiter_texted = false
VAR it_notice_read = false
VAR owen_refused_password = false // Synced scenario global (puzzle R1 P6): set by Owen; read here for the status line (R2-3)
VAR halloran_ko = false // Synced scenario global (KO): read by the status read (scenario design R1, m5)
VAR door_log_hinted = false // Synced scenario global (pass 5 puzzle R1, P1/D-D): HaX has spelled out the front-door method; set here only. Bars the early-naming reward
VAR door_log_reasoned_first = false // Synced scenario global (pass 5 R3-1): the front-door reason given in a reason menu, before the naming; set only in the *log_reason_right knots. The early-naming reward reads this, not door_log_reasoned
VAR torres_hostile = false // Synced scenario global (struggling run A, D1): Torres has turned on the player; set by the npc_hostile_state_changed mapping
VAR torres_called_in = false // Synced scenario global (struggling run A, D1): the player backed off and HaX sent Security; set here only. Hides Torres; read by the debrief and credits
VAR torres_reason_guessed = false // Synced scenario global (pass 5 R2 B2): a wrong reason or a wrong name was tried; also set by Patricia (m05_npc_patricia_morgan, m05_phone_patricia). Excludes the early-naming reward
VAR why_retry = false // Local: a partial answer was given in this reason menu, so the player may leave it
VAR envelope_posted = false // Synced scenario global: Torres posted the TalentStack envelope on the turn route
VAR recruiter_deal_accepted = false // Synced scenario global: the player took the Recruiter's envelope deal
VAR upload_drive_pulled = false // Synced scenario global: the upload drive has been pulled; set by m05_torres_confrontation and post_ko_safety_net here
VAR envelope_taken = false // Synced scenario global: the player holds the TalentStack envelope; set on pickup
VAR hax_lethal_pushed = false // Local (OC3): HaX has already asked once for an ambulance on the lethal path

// Field-guide exposure flags. Each _offered is set by an eventMapping when
// the player meets the thing the guide is about; each _hint_given is set
// here when the guide is handed over.
VAR bludit_guide_offered = false
VAR bludit_guide_hint_given = false
VAR lockpicking_guide_offered = false
VAR lockpicking_guide_hint_given = false
VAR recon_guide_offered = false
VAR recon_guide_hint_given = false
VAR privesc_guide_offered = false
VAR privesc_guide_hint_given = false
VAR rfid_guide_offered = false
VAR rfid_guide_hint_given = false
VAR fingerprint_guide_hint_given = false // The kit is in the start bag, so vault_reader_seen is the offer

// Hub topic retirement flags
VAR recruitment_method_discussed = false
VAR leverage_discussed = false
VAR journal_discussed = false
VAR architect_discussed = false
VAR recruiter_discussed = false
VAR flag1_discussed = false
VAR flag2_discussed = false
VAR flag3_discussed = false
VAR flag4_discussed = false
VAR confrontation_advice_given = false

// Root divert (m03/m04 pattern). When a conversation has ended, the engine
// restores only its variables on the next talk and continues from the root.
-> start

=== function ashworth_lead()
~ return found_ashworth_notice or found_ashworth_vetting

// Server trust S9: an Owen relay copy is still with HaX. The obtained/held globals come from the pickup, so they stay
// false when a give was refused. The office card also needs torres_suspected, as in on_owen_ko_relay; the door log is
// skipped once the player has read one.
=== function owen_relay_missing()
{ has_keycard and not server_badge_obtained:
    ~ return true
}
{ has_notes and not server_password_obtained:
    ~ return true
}
{ has_keycard and torres_suspected and not office_card_obtained:
    ~ return true
}
{ has_notes and not door_log_held and not found_door_log:
    ~ return true
}
~ return false

=== function has_motive()
~ return found_medical_bills or found_torres_journal or found_vetting_file

=== function has_exfil()
// Post-engine follow-ups (2026-10-16, D1): the VM's flag-3 manifest now shows
// only badge #4471, so flag 3 counts only once the door log has tied that spare
// to his front-door swipe (door_log_reasoned): the deduction, not the VM, names him.
~ return found_upload_schedule or ((flag3_submitted or found_manifest) and door_log_reasoned) // E9 (2026-10-17): the printed manifest shows badge #4471, not his name

=== function all_flags_in()
~ return flag1_submitted and flag2_submitted and flag3_submitted and flag4_submitted

// ===========================================
// ENTRY POINT
// ===========================================

=== start ===
// S6: a player who rings in after going public gets the exposure call first, once (the scenario also
// rings this knot when the fate is set).
{final_choice == "public_exposure" and not exposure_call_heard:
    -> exposure_call
}
// PASS 5 (A6): the opening call only fits the early game, so it also checks
// the night. (Ink locals such as first_contact survive a page reload, as the
// engine saves them (browser-confirmed, 2026-10-13); the check is a backstop.)
{first_contact:
    ~ first_contact = false
    {not server_door_seen and not torres_suspected and not flag1_submitted and final_choice == "":
        -> first_call
    }
}
-> support_hub

// ===========================================
// EXPOSURE CALL (S6): HaX rings after the player goes public
// ===========================================

=== exposure_call ===
// lint: call-knot
#speaker:agent_0x99
~ exposure_call_heard = true

I hope it was worth it.

-> exposure_call_choices

=== exposure_call_choices ===
// lint: call-knot
+ [The programme needed to be seen.]
    It will be. So will you. Patricia's phone won't stop once the story runs.
    #exit_conversation
    -> DONE
+ [I know what it cost.]
    Then keep your head down until we bring you in. The sweep is still yours to do.
    #exit_conversation
    -> DONE

=== first_call ===
#speaker:agent_0x99

Someone in that building is feeding ENTROPY the keys to the 999 dispatch network. Find them before half past eight tonight.

-> first_call_choices

=== first_call_choices ===
// PASS 5 R4 N2: a chat closed on these choices reopens here; once the night has
// moved on (start's staleness test, reversed) it lands on the hub instead.
{server_door_seen or torres_suspected or flag1_submitted or final_choice != "": -> support_hub}
+ [I'll get to work.]
    -> support_hub

+ [What should I know going in?]
    Nobody in there is your enemy by default. One person in that office has sold the keys.
    Talk to people. The evidence will give you who and why. You need both before you confront anyone.
    -> support_hub

+ [Anything I should be careful of?]
    Don't show your hand early. If the insider hears Security has a name, they'll bring the upload forward.
    And watch for anyone who reaches out to you directly. ENTROPY recruits. You might be on someone's list tonight.
    -> support_hub

// ===========================================
// SUPPORT HUB (gated by mission state)
// PASS 5 (A6): m04's shape. Choices only, most urgent first; topics appear
// at their beat and retire through their own guards. The field guides are
// one choice. The two fixed choices ("Where do I stand?" and the exit) sit
// last, so the hub is never empty and a stuck player always has the
// progress read to fall back on.
// ===========================================

=== support_hub ===
#speaker:agent_0x99

// A2: the way out once the fate is set. First, because it ends the mission.
+ {final_choice != "" and not mission_complete} [I'm done here. Call me.]
    #place_call:extract_call
    -> DONE

// Server trust S9: a relay copy that did not reach the kit (the server refused it, or the page reloaded first).
+ {patricia_ko and not relay_pass_received and has_id_badge} [Patricia's pass never reached my kit. Can you send it again?]
    -> resend_patricia_pass

+ {owen_ko and owen_relay_missing()} [Owen's copies never reached my kit. Can you send them again?]
    -> resend_owen_relay

+ {patricia_ko and not torres_identified} [Patricia's down. I'll give you the name instead.]
    -> name_to_hax

// Struggling run A (D1): the way back from a fight. Second, as it is urgent.
+ {torres_hostile and not torres_ko and final_choice == ""} [I can't take him. Send Security.]
    -> call_in_security

// Not mid-fight: the advice is moot, and Send Security takes its slot (hub cap 9).
+ {torres_identified and final_choice == "" and not confrontation_advice_given and not torres_hostile} [I'm going in. Soft or hard?]
    -> confrontation_advice

// Engine regression 2026-10-16 (E5): not "just", which read wrong long after the call.
+ {recruiter_contacted_player and not recruiter_discussed} [The Recruiter rang me.]
    -> topic_recruiter

// Phase 4 dialogue C1 (D5-2, P10): the hub is capped at nine choices. The
// pamphlet topic retires once he is named; the debt and the moral board fold
// into one "About Torres" choice (choices-only follow-up); the four flag
// topics fold into one that answers the newest flag (the flags can arrive in
// any order since P3).
+ {found_pamphlet and not recruitment_method_discussed and not torres_identified} [Someone here has been talking to a recruiter called TalentStack.]
    -> topic_recruitment_method

// m13: any motive find, the journal included.
+ {torres_suspected and has_motive() and final_choice == ""} [I need to talk about Torres.]
    -> about_torres

+ {found_torres_journal and not journal_discussed and final_choice == ""} [I've read his journal. He knew.]
    -> topic_journal

+ {architect_approval_confirmed and not architect_discussed} [The Architect signed off on the casualty projection.]
    #place_call:topic_architect
    -> DONE

+ {(flag1_submitted and not flag1_discussed) or (flag2_submitted and not flag2_discussed) or (flag3_submitted and not flag3_discussed) or (flag4_submitted and not flag4_discussed)} [About that flag.]
    -> flag_news

// ---- Field guides, one choice. Exposure-gated: offered by an eventMapping
// ---- when the player meets the obstacle, handed over here on request.
+ {(bludit_guide_offered and not bludit_guide_hint_given) or (lockpicking_guide_offered and not lockpicking_guide_hint_given) or (recon_guide_offered and not recon_guide_hint_given) or (privesc_guide_offered and not privesc_guide_hint_given) or (rfid_guide_offered and not rfid_guide_hint_given) or (vault_reader_seen and not fingerprint_guide_hint_given)} [Send me a field guide.]
    -> field_guides

// ---- Always available: the fallback that stops this hub ever running dry.
+ [Where do I stand?]
    -> report_progress

+ [Nothing right now.]
    #exit_conversation
    Understood. I'm on the line if that changes.
    -> support_hub

// Choices-only: the guides on offer and not yet sent (m04 field_guides).
=== field_guides ===
+ {rfid_guide_offered and not rfid_guide_hint_given} [The badge-cloning guide.]
    -> request_rfid_guide
+ {lockpicking_guide_offered and not lockpicking_guide_hint_given} [The lockpicking guide.]
    -> request_lockpicking_guide
+ {vault_reader_seen and not fingerprint_guide_hint_given} [The fingerprint guide.]
    -> request_fingerprint_guide
+ {recon_guide_offered and not recon_guide_hint_given} [The network mapping guide.]
    -> request_recon_guide
+ {bludit_guide_offered and not bludit_guide_hint_given} [The Bludit guide.]
    -> request_bludit_guide
+ {privesc_guide_offered and not privesc_guide_hint_given} [The sudo guide.]
    -> request_privesc_guide
+ [Not now.]
    -> support_hub

// ===========================================
// EVIDENCE TOPICS
// ===========================================

=== topic_recruitment_method ===
#speaker:agent_0x99
~ recruitment_method_discussed = true

TalentStack Executive Recruiting is the Insider Threat Initiative's front. "R." is the Recruiter.

She finds someone in trouble and makes an offer. By the time they read the small print, they've already spent the money.

An answer scribbled on the back of that leaflet means somebody here said yes, a while ago.

-> topic_recruitment_method_choices

=== topic_recruitment_method_choices ===
+ [So I'm looking for a target, not a recruiter.]
    Probably. The Recruiter doesn't sit on site; too much exposure. Look for access, and a reason to need money fast.
    -> support_hub

+ [Then I'm looking for whoever wrote on the back.]
    Handwriting, initials, the desk it came from. Start there.
    -> support_hub

=== topic_leverage ===
#speaker:agent_0x99
~ leverage_discussed = true

{
- found_medical_bills:
    A trial abroad, a wife with Stage 3 cancer, and nobody left to ask.
    That's a target file.
- found_vetting_file:
    Undeclared loans, a second charge on the house, and treatment abroad no insurer will cover. That's a target file.
- else:
    Debt relief and a retainer, in his own handwriting, and a trial dose booked for Monday. That's a target file.
}

ENTROPY rarely recruits believers. They recruit desperate people and sell them the belief afterwards, so it feels like their idea.

-> topic_leverage_choices

=== topic_leverage_choices ===
+ [That's monstrous.]
    It's efficient. Some nights that's worse.
    -> support_hub

+ [Desperate people can still say no.]
    They can. Remember that when you're in front of him.
    -> support_hub

=== topic_journal ===
#speaker:agent_0x99
~ journal_discussed = true

Then you've watched him talk himself round, on paper. Thirty to forty-five lives, written down, and he kept going.

That should worry you more than the pitch. He knows the cost, and decided he could live with it.

-> topic_journal_choices

=== topic_journal_choices ===
+ [Does that change how I approach him?]
    Don't expect him to be surprised when you lay it out. He already knows.
    What you can offer is a way out he hasn't let himself look at.
    -> support_hub

+ [He also wrote that he doesn't recognise himself.]
    He did. That line's what you can work with.
    -> support_hub

=== topic_architect ===
// lint: call-knot
#speaker:agent_0x99
{
    - call_is_callback: Thank you. Listen.
    - call_answer_seconds > 10: Finally. Sit down for this.
}
The Architect's own authorisation. I've read it twice. A casualty projection, reviewed, and signed off as an acceptable cost.

// Blind m05 #4: the call opening, the authorisation and the two follow-ups arrived as one run. A
// one-option beat after the authorisation lets it land; the player taps on for the rest.
+ [Go on.]
    -> topic_architect_more

=== topic_architect_more ===
// lint: call-knot
#speaker:agent_0x99
No rogue cell improvised that. Someone priced human lives and approved the invoice.

// Blind run A (2026-10-16, M1): HaX doesn't name Torres before the player
// has something on him. VM weave fix R19: the name is held until the player
// has actually named Torres (torres_identified), not merely suspects him, so
// the flag-3/flag-4 deduction stays the player's to make.
{torres_identified:
    It's the strongest thing you'll find tonight. It puts this above Torres.
- else:
    It's the strongest thing you'll find tonight. It puts this above whoever's staging it here.
}

-> topic_architect_choices

=== topic_architect_choices ===
// lint: call-knot
+ [This is bigger than one insider.]
    {torres_identified:
        It always was. Torres carried it out. The Architect approved it. Both go in the file.
    - else:
        It always was. Your insider carried it out. The Architect approved it. Both go in the file.
    }
    ~ architect_discussed = true
    #exit_conversation
    -> DONE

+ {torres_identified} [Then Torres is the only thread we've got to it.]
    {final_choice == "":
        For tonight, yes. Bear that in mind when you decide what happens to him.
    - else:
        For tonight, yes. Whatever you decided for him, this page goes in the file with him.
    }
    ~ architect_discussed = true
    #exit_conversation
    -> DONE

+ {not torres_identified} [Then the insider is the only thread we've got to it.]
    For tonight, yes. Find them first. Then bear it in mind when you decide what happens to them.
    ~ architect_discussed = true
    #exit_conversation
    -> DONE

=== topic_recruiter ===
#speaker:agent_0x99
~ recruiter_discussed = true

The Recruiter runs ENTROPY's talent pipeline from behind a search firm. If she rang you herself, you've worried her.

Whatever she offered, she's very good at making a bad trade sound reasonable. It's the whole of her job.

-> topic_recruiter_choices

=== topic_recruiter_choices ===
+ [She offered me a deal.]
    Of course she did. Weigh what it costs. Forget how it sounded.
    -> support_hub

+ [I'll be careful.]
    -> support_hub

// ===========================================
// FLAG NEWS (Phase 4 dialogue C1, D5-2 / D5-15 / D5-17)
// One choice for the flags. The newest flag answers; advice for an older
// flag is stale once a later one is in, so it retires too. The flag texts
// (erb) already name each flag, so nothing here repeats them.
// ===========================================

=== flag_news ===
#speaker:agent_0x99
{
- flag4_submitted and not flag4_discussed:
    ~ flag1_discussed = true
    ~ flag2_discussed = true
    ~ flag3_discussed = true
    ~ flag4_discussed = true
    // Struggling run A (D2): no name until the player has given one.
    {
    - final_choice != "":
        That's the number he read, and kept going.
    - torres_identified:
        Read the number on that sign-off before you face Torres. He's seen it too.
    - else:
        Read the number on that sign-off. Whoever's been staging this has seen it too.
    }
- flag3_submitted and not flag3_discussed:
    ~ flag1_discussed = true
    ~ flag2_discussed = true
    ~ flag3_discussed = true
    // Proof E: flag 3 can go in early, so this names the same gap as report_progress.
    {
    - not flag1_submitted:
        Flag 1's still out. Map the subnet and find the handover note.
    - not flag2_submitted:
        That one came early. Flag 2's still on the portal. Log in and use the upload flaw.
    - else:
        For root, see what that account can run. The authorisation sits where only root can read. {privesc_guide_hint_given:The sudo guide's in your kit.|Ask me for the sudo guide.}
    }
- flag2_submitted and not flag2_discussed:
    ~ flag1_discussed = true
    ~ flag2_discussed = true
    Start with the box's user accounts.
- else:
    ~ flag1_discussed = true
    // R1 review: after flag 1 the player holds the note, not a login.
    {portal_login_found:
        Flag one's verified. Use the login card on the portal next.
    - else:
        The login card's in the IT on-call lockbox, on the server-room rack. The upload flaw needs you logged in.
    }
}
-> support_hub

// The debt and the moral board, behind one hub choice (D5-2).
=== about_torres ===
+ {not leverage_discussed} [Is the debt the hook?]
    -> topic_leverage
+ [What ENTROPY did to him. Help me think it through.]
    -> moral_sounding_board
+ [Not now.]
    -> support_hub

// ===========================================
// NAMING THE INSIDER TO HAX (Patricia KO'd)
// ===========================================

=== name_to_hax ===
// PASS 3 (review r3 M3): a re-navigated chat must never replay the naming.
{torres_identified: -> support_hub}
#speaker:agent_0x99
Go on. Who?
-> name_to_hax_who

// PASS 4 (whodunnit): only the names the player has a reason for, as with
// Patricia. Choices-only knot, so a re-navigation replays nothing.
=== name_to_hax_who ===
{torres_identified: -> support_hub}
+ {found_door_log and not halloran_accused} [Dr Ruth Halloran.]
    -> hax_accuse_halloran
// Struggling run A (D3, M3): a wrong name ends the call.
// D136 a: Ben is a live name once the player holds his folder, his notice or the log.
// With the log it is a guess; without it HaX points at the log, free.
+ {found_door_log or ashworth_lead()} [Ben Ashworth.]
    ~ ashworth_named = true
    {found_door_log:
        ~ torres_reason_guessed = true
        Ben's on that log one evening, at eight. Patricia's transfers run two till four in the morning.
        Don't guess at me. Come back when you're sure.
    - else:
        Short of money and on evening runs. That's a lead, not a case. Check his times on the badge log, then come back.
    }
    #exit_conversation
    -> support_hub
+ {found_door_log or torres_suspected or has_motive() or has_exfil()} [David Torres.]
    -> hax_name_torres
+ [Not yet.]
    -> support_hub

=== hax_accuse_halloran ===
{halloran_accused or torres_identified: -> support_hub}
#speaker:agent_0x99
{found_halloran_alibi:
    // Puzzle R1 (P2): striking a cleared decoy is a guess too.
    ~ torres_reason_guessed = true
    Halloran was in Zurich the night that badge first went in. You know that.
    Don't guess at me. Come back when you're sure.
    #exit_conversation
    -> support_hub
}
Ruth. Why?
-> hax_halloran_why

// OC5 / H1: same reason menu as Patricia, then a motive step. The trap still springs.
=== hax_halloran_why ===
{halloran_accused or torres_identified: -> support_hub}
#speaker:agent_0x99
+ {found_door_log} [Her spare is on the server hallway at night. It's in the badge log.]
    And why would Ruth sell?
    -> hax_halloran_motive
+ [Her own badge came in after seven on the nights the spare was used.]
    ~ torres_reason_guessed = true
    Her own badge never comes in after seven. Read the log again.
    #exit_conversation
    -> support_hub
+ [Ben Ashworth's badge is on the server hallway those same nights.]
    ~ torres_reason_guessed = true
    Ben is on that log one evening, on his own badge. That isn't Ruth.
    #exit_conversation
    -> support_hub
+ {found_door_log} [Her spare was swiped on the 23rd. She's the one carrying it.]
    ~ torres_reason_guessed = true
    Her spare. Not her hand on it. Who else could carry it?
    #exit_conversation
    -> support_hub
+ {not found_door_log} [I can't prove the timing yet. Owen prints the door log.]
    Get Owen's door log first. Then ring me.
    #exit_conversation
    -> support_hub
// N5 (R4): always-on cost-free exit.
+ [Not yet. I want to check something first.]
    Do. Ring me when it hangs together.
    #exit_conversation
    -> support_hub

=== hax_halloran_motive ===
{halloran_accused or torres_identified: -> support_hub}
#speaker:agent_0x99
+ [She wants the research published, and the CEO blocked her.]
    -> hax_halloran_suspend
+ {found_halloran_vetting} [TalentStack approached her at a conference in Switzerland last September.]
    -> hax_halloran_suspend
+ [The spare is hers. She wants the night log left unread.]
    -> hax_halloran_suspend
// N6 (R4): near-duplicate rejected option dropped. N5 (R4): always-on exits.
+ {not found_halloran_vetting} [I'd better read the files first.]
    Do. Ring me when it hangs together.
    #exit_conversation
    -> support_hub
+ {found_halloran_vetting} [Not yet. I need to think it through.]
    Do. Ring me when it hangs together.
    #exit_conversation
    -> support_hub

=== hax_halloran_suspend ===
{halloran_accused or torres_identified: -> support_hub}
#speaker:agent_0x99
All right. I'll have QDC's night desk suspend her access.
~ halloran_accused = true
If she's the wrong name, the right one has just watched Security move. Be sure about the next one.
#exit_conversation
-> support_hub

=== hax_name_torres ===
{torres_identified: -> support_hub}
#speaker:agent_0x99
// Struggling run A (D3): with both halves, the player states the case.
{has_motive() and has_exfil():
    // PX #442 t1: the case is complete in this chat, so the 'Call her' text stays quiet.
    ~ case_completed_with_patricia = true
    {torres_reason_guessed:
        Second go. Why him? Then the proof.
    - else:
        Go on. Why him? Then the proof.
    }
    -> hax_case_why
- else:
    // PASS 5 R2 (B2): the retry is allowed, and noticed.
    {torres_reason_guessed:
        Second go. Make it count.
    - else:
        Why him?
    }
    ~ why_retry = false
    -> hax_torres_why
}

// Struggling run A (D3): choices-only, as Patricia's case_why; a wrong answer
// ends the call.
=== hax_case_why ===
{torres_identified: -> support_hub}
+ {recruiter_contacted_player} [The Recruiter rang me tonight. She'd have rung him the same way.]
    ~ torres_reason_guessed = true
    Maybe. That's how she works, not why he said yes.
    #exit_conversation
    -> support_hub
+ {found_stand_down_email or found_vetting_file} [The CEO stood your investigation down. Someone senior is covering for him.]
    ~ torres_reason_guessed = true
    That's why nobody caught him. I asked why he did it.
    #exit_conversation
    -> support_hub
+ {found_medical_bills or found_vetting_file} [Money. His wife's treatment isn't covered, and he's borrowed against the house.]
    {hax_proof_given:
        Money, and you've shown me how. That's both.
        -> hax_named
    }
    Money. And the proof it's leaving?
    -> hax_case_proof
+ {found_torres_journal} [His own journal. He knows what it costs, and he's doing it anyway.]
    {hax_proof_given:
        In his own hand, and you've shown me how. That's both.
        -> hax_named
    }
    In his own hand. And the proof it's leaving?
    -> hax_case_proof
+ {not found_stand_down_email and not found_vetting_file} [I need to put it together properly first.]
    Do. Ring me when it hangs together.
    #exit_conversation
    -> support_hub

=== hax_case_proof ===
{torres_identified: -> support_hub}
+ {found_door_log} [His badge is on the server hallway those nights.]
    ~ torres_reason_guessed = true
    Read it again. His badge never touches the server hallway. Hers does.
    #exit_conversation
    -> support_hub
+ {(flag3_submitted or found_manifest) and found_door_log} [The staging manifest. Badge 4471 staged it, and his swipe lets that spare in.]
    -> hax_named
+ [He's been in late, and nobody else has.]
    ~ torres_reason_guessed = true
    Late isn't leaving. I need the data going out, under his name.
    #exit_conversation
    -> support_hub
+ {found_upload_schedule} [The upload schedule. He's the operator, on site, tonight.]
    -> hax_named

=== hax_named ===
{torres_identified: -> support_hub}
#speaker:agent_0x99
That's enough for me. I'm flagging him now.
{halloran_accused:
    And I'll get Halloran's access back on.
}
#complete_task:identify_torres
~ torres_identified = true
~ case_completed_with_patricia = true
~ patricia_authorised_office = true
{
- in_vault:
    You're already in the data centre. Stay there. That's the terminal he has to come back to.
- not torres_print_collected and not vault_reader_seen and (not server_password_obtained or owen_ko):
    The data centre door runs on fingerprints, and it just logged his. He's at the upload terminal.
- else:
    The data centre door just logged his print. He's at the upload terminal.
}
{not owen_ko and not office_card_obtained and not office_ok_said:
    Owen's been told you can have the spare for his office.
}
// PASS 4 fix 6: say now, not after the climax, that the portal still matters.
{not all_flags_in():
    Stop him first. But I want every flag off that portal before I pull you out.
}
// PASS 4 fix 12: the urgency matches what the player is carrying. Inside the vault there is nowhere to send them.
{
- in_vault:
- torres_print_collected:
    You've got his print. The window's close. Go.
- not vault_reader_seen:
    Get his print, then get down there. The window's close.
- else:
    You'll need his print first. His office. Then move.
}
-> hax_named_close

=== hax_named_close ===
+ {found_door_log and not door_log_reasoned} [And the badge log. He comes in the front door six minutes before her spare.]
    ~ door_log_reasoned = true
    Every night. That's the one.
    -> hax_named_close
+ [On my way.]
    #exit_conversation
    -> support_hub

// Some evidence, not both halves: enough to search his office.
// PASS 5 (A4): with Owen down, HaX rebuilds the spare in the call. The relay
// flag is set before torres_suspected, so the room-entry relay mapping (which
// checks owen_office_card_relayed) never opens a second chat over this one.
=== hax_partial_naming ===
{owen_ko and not office_card_obtained and not owen_office_card_relayed:
    ~ owen_office_card_relayed = true
    #give_item:keycard:relayed_torres_office_card
    That's enough to look in his office. Owen can't hand you the spare, so I've rebuilt it. It's in your kit.
}
~ torres_suspected = true
{not owen_ko and not office_card_obtained and not office_ok_said:
    ~ office_ok_said = true
    That's enough to look in his office. I'll tell Owen you can have the spare.
}
-> support_hub

// A partial answer does hax_partial_naming's work, then the reason menu comes
// back (DEBRIEF TRIM, part 3): the right reason, or "That's all I have for now."
=== hax_partial_retry ===
~ why_retry = true
{owen_ko and not office_card_obtained and not owen_office_card_relayed:
    ~ owen_office_card_relayed = true
    #give_item:keycard:relayed_torres_office_card
    That's enough to look in his office. Owen can't hand you the spare, so I've rebuilt it. It's in your kit.
}
~ torres_suspected = true
{not owen_ko and not office_card_obtained and not office_ok_said:
    ~ office_ok_said = true
    That's enough to look in his office. I'll tell Owen you can have the spare.
}
-> hax_torres_why

// Round 3: the shared reason menu (as Patricia's torres_why). Choices-only;
// a wrong reason ends the call.
=== hax_torres_why ===
{torres_identified: -> support_hub}
+ {why_retry} [That's all I have for now.]
    -> support_hub

+ {found_door_log} [His badge is on the server hallway those nights.]
    ~ torres_reason_guessed = true
    Read it again. His badge never touches the server hallway. Hers does.
    #exit_conversation
    -> support_hub
+ {found_door_log} [Ben's badge is in the log on the 24th. He's the one going in.]
    ~ torres_reason_guessed = true
    Once, at eight, on his own card. That's not the pattern.
    #exit_conversation
    -> support_hub
+ {found_door_log} [His badge comes in the front door six minutes before her spare. Every night.]
    -> hax_log_reason_right
+ {halloran_questioned} [Halloran puts him in her lab after hours, and the spare is the lab's.]
    Her word, about her own badge. Enough to look, not to act.
    -> hax_partial_retry
+ {not found_door_log} [I can't prove the timing yet. Owen prints the door log.]
    Not yet, then. Owen has the log. Ring me with what's on it.
    #exit_conversation
    -> support_hub

=== hax_log_reason_right ===
#speaker:agent_0x99
~ door_log_reasoned = true
~ door_log_reasoned_first = true
Checked. All four nights.
// Fixes round 3 (2026-10-17, blind B findings 3 and 4): as Patricia's
// log_reason_right. With the proof now complete and a motive in hand, ask for
// the why here; a right answer is the naming.
{has_motive() and has_exfil():
    ~ torres_suspected = true
    ~ hax_proof_given = true
    ~ case_completed_with_patricia = true
    With the {found_upload_schedule:upload schedule|staging manifest}, that's your proof. Now why?
    -> hax_case_why
}
// D1 (2026-10-16): with flag 3 in, that spare staged the manifest.
{
- flag3_submitted:
    And that spare staged the portal manifest. Now find me why.
- has_motive():
    Now get me proof it's leaving.
- else:
    Now find me why, and proof it's leaving.
}
-> hax_partial_naming

// ===========================================
// KO RELAYS
// ===========================================

// npc_ko:patricia_morgan. obtain_security_badge is a collect task, so the
// player needs a real id_badge; and the office card no longer needs her say-so.
=== on_patricia_ko_relay ===
#speaker:agent_0x99
#give_item:id_badge:relayed_contractor_pass
~ patricia_authorised_office = true
~ patricia_authorised_server = true
Patricia's down. She was our way into that building.
I've printed you a contractor pass against their visitor system. It's in your kit.
{
- not owen_ko and not server_password_obtained:
    Owen will get a message "from Security". Ask him for the server-room password, and for an office spare once you've got grounds to search one.
- not owen_ko and not office_card_obtained:
    Owen will get a message "from Security". He'll give you an office spare once you've got grounds to search one.
}
{not torres_identified:
    When you've got a name and the proof, bring it to me instead.
}
-> on_patricia_ko_relay_choices

=== on_patricia_ko_relay_choices ===
+ {not torres_identified} [Understood. I'll bring it to you.]
    #exit_conversation
    -> support_hub
+ {torres_identified} [Understood.]
    #exit_conversation
    -> support_hub

// Server trust S9: re-offers, each item only while HaX still holds it and the player has not got it.
// One short new line per item (each give tag sits above its own line).
=== resend_patricia_pass ===
#speaker:agent_0x99
// A choice kept from before a reload can outlive the item: say so, and give nothing.
{not has_id_badge:
    I've nothing left to send. It's all in your kit.
    -> resend_done
}
#give_item:id_badge:relayed_contractor_pass
Sending the contractor pass again. Check your kit.
-> resend_done

=== resend_done ===
+ [Thanks.]
    #exit_conversation
    -> support_hub

=== resend_owen_relay ===
#speaker:agent_0x99
// A choice kept from before a reload can outlive the item: say so, and give nothing.
{not owen_relay_missing():
    I've nothing left to send. It's all in your kit.
    -> resend_done
}
Sending what's missing. Check your kit.
{has_keycard and not server_badge_obtained:
    #give_item:keycard:relayed_server_badge
    Owen's badge copy.
}
{has_notes and not server_password_obtained:
    #give_item:notes:relayed_server_password_note
    The server-room password note.
}
{has_keycard and torres_suspected and not office_card_obtained:
    #give_item:keycard:relayed_torres_office_card
    The spare for Torres' office.
}
{has_notes and not door_log_held and not found_door_log:
    #give_item:notes:relayed_door_log
    The night badge log.
}
-> resend_done

// npc_ko:owen_gallagher. His office card and password note now drop on a KO
// (npc-hostile.js:256-261), but his badge is an rfidCard, not an item. HaX
// pushes working copies of all three as a safety net, and says the vault
// line Owen would have said at the password handover (PASS 3 P5/P6).
// PASS 5 (A4): the office spare only once someone suspects Torres. Before
// that, on_owen_ko_office_card pushes it later (room-entry mapping on
// torres_suspected with owen_ko), or hax_partial_naming does in the call.
// A3: two prints enrolled on the vault, so the line no longer names him.
=== on_owen_ko_relay ===
#speaker:agent_0x99
#give_item:keycard:relayed_server_badge
#give_item:notes:relayed_server_password_note
Owen's down. That wasn't how I'd have done it.
I've rebuilt his badge from the reader logs. It's in your kit.
So is the server-room password. It was sitting in IT's ticket queue.
{torres_suspected and not office_card_obtained and not owen_office_card_relayed:
    ~ owen_office_card_relayed = true
    #give_item:keycard:relayed_torres_office_card
    And IT's spare for Torres' office, since that's where the evidence points.
}
{not door_log_held and not found_door_log:
    #give_item:notes:relayed_door_log
    And the night badge log he'd have pulled for you. Read it properly.
}
// R4 N5: both leads by name, as Owen says it.
Past the server room is the key vault. Fingerprint reader, two prints enrolled: Dr Halloran's and David Torres'.
-> on_owen_ko_relay_choices

=== on_owen_ko_relay_choices ===
+ [I'll manage.]
    #exit_conversation
    -> support_hub

// PASS 5 (A4): reached by the room_entered mapping once Torres is suspected
// with Owen down and no office card yet. Text first, choices in a text-free
// knot (phone reopen rule).
=== on_owen_ko_office_card ===
{office_card_obtained or owen_office_card_relayed: -> support_hub}
#speaker:agent_0x99
~ owen_office_card_relayed = true
#give_item:keycard:relayed_torres_office_card
That's enough to look in Torres' office. Owen can't hand you the spare, so I've rebuilt it from the reader logs. It's in your kit.
-> on_owen_ko_office_card_choices

=== on_owen_ko_office_card_choices ===
+ [Thanks.]
    #exit_conversation
    -> support_hub

// room_entered:data_center while Torres is KO'd and no fate is set: the
// post-KO person-chat was lost (a reload mid-choice). Same two choices.
=== post_ko_safety_net ===
#speaker:agent_0x99
{final_choice != "":
    -> support_hub
}
{upload_drive_pulled:
    Torres is still on the floor, barely moving. The upload's stopped.
- else:
    Torres is still on the floor, barely moving. Pull the drive first.
}
What are you doing with him?
-> post_ko_safety_net_choices

=== post_ko_safety_net_choices ===
{final_choice != "": -> support_hub}
+ [{not upload_drive_pulled:I'll pull the drive and stay with him|I'm staying with him}. Get an ambulance down here.]
    ~ upload_drive_pulled = true
    ~ torres_arrested = true
    #complete_task:make_critical_choice
    ~ final_choice = "combat_nonlethal"
    {patricia_ko:
        Calling it now. The police will come with the ambulance, and nobody will ask who rang. Keep his airway clear.
    - else:
        Calling it now. Patricia will ring the police. Keep his airway clear.
    }
    -> post_ko_safety_net_sweep
+ [{not upload_drive_pulled:I'll pull the drive, but I'm leaving him|I'm leaving him}. He's not my problem.]
    ~ upload_drive_pulled = true
    -> post_ko_lethal_push

=== post_ko_lethal_push ===
{final_choice != "": -> support_hub}
#speaker:agent_0x99
{not hax_lethal_pushed:
    ~ hax_lethal_pushed = true
    Twenty minutes and he lives. Ring it in.
}
-> post_ko_lethal_push_choices

=== post_ko_lethal_push_choices ===
{final_choice != "": -> support_hub}
+ [Get an ambulance down here.]
    ~ torres_arrested = true
    #complete_task:make_critical_choice
    ~ final_choice = "combat_nonlethal"
    {patricia_ko:
        Calling it now. The police will come with the ambulance, and nobody will ask who rang. Keep his airway clear.
    - else:
        Calling it now. Patricia will ring the police. Keep his airway clear.
    }
    -> post_ko_safety_net_sweep
+ [I said leave him.]
    #complete_task:make_critical_choice
    ~ final_choice = "combat_lethal"
    ...Understood. I'll note the time.
    -> post_ko_safety_net_sweep

// Struggling run A (D1): Torres is hostile and the player backs off. Security
// (or, with Patricia down, the night desk and the police) takes him; the
// breaker stops the upload at 99. The cost: nobody talked to him, so no deal
// and no turn; the debrief and the credits say so. The vault guard walks in
// and takes Torres out; he stays visible until that walk-in. Re-checks the fate first, so a reopen replays nothing.
=== call_in_security ===
{final_choice != "": -> support_hub}
#speaker:agent_0x99
~ torres_called_in = true
~ torres_hostile = false
~ torres_arrested = true
#complete_task:confront_torres
#complete_task:make_critical_choice
~ final_choice = "arrest"
{patricia_ko:
    Calling QDC's night desk. Two guards, and someone on the data-centre breaker. I'll ring the police from a number that leads nowhere.
- else:
    Calling Patricia. Two guards are on their way, and someone's on the data-centre breaker. Stay out of his reach.
}
{halloran_accused:
    ...Power's off down there. The bar hit ninety-nine per cent first. They're walking him out.
- else:
    ...Power's off down there. The upload was nearly done. They're walking him out.
}
He won't talk to anyone tonight, least of all us.
-> post_ko_safety_net_sweep

// PASS 5 (A2): the phone-fate path gets the same sweep-then-call-in as the
// person-chat one (whose text comes from the conversation_closed mappings).
=== post_ko_safety_net_sweep ===
// R2 (m5): no leisurely sweep beside a man left to die.
// R3-2: left to die with flags still out: no sweep, no "Good."
{
- final_choice == "combat_lethal" and not all_flags_in():
    He's still on that floor, and the upload's dead. Finish the research server: all four flags in the drop-site, then call me.
- not all_flags_in():
    The upload's dead. Finish the research server: all four flags in the drop-site. Then sweep the vault and call me.
- final_choice == "combat_lethal":
    If you're leaving him there, take what's on that desk and go. Call me.
- else:
    Sweep the vault before you go. Then call me and I'll bring you in.
}
#exit_conversation
-> support_hub

// ===========================================
// FIELD GUIDE HANDOVERS
// ===========================================

=== request_bludit_guide ===
#speaker:agent_0x99
~ bludit_guide_hint_given = true
#give_item:lab-workstation:safetynet_field_guide_bludit_cms

Bludit guide's in your kit. Start with what's leaked in plain sight, then the authenticated upload flaw for a shell.

-> request_bludit_guide_choices

=== request_bludit_guide_choices ===
+ [Got it.]
    Recon first. A leaked login gets you further than guessing ever will.
    -> support_hub

=== request_lockpicking_guide ===
#speaker:agent_0x99
~ lockpicking_guide_hint_given = true
#give_item:lab-workstation:safetynet_field_guide_lockpicking

Lockpicking guide's in your kit.

Light tension, find the binding pin, set it, repeat. Don't force it.

-> request_lockpicking_guide_choices

=== request_lockpicking_guide_choices ===
+ [Thanks.]
    Quiet hands. It'll give.
    -> support_hub

=== request_fingerprint_guide ===
#speaker:agent_0x99
~ fingerprint_guide_hint_given = true
#give_item:lab-workstation:safetynet_field_guide_fingerprints

On its way. Dust lightly, and press out every bubble before you peel the tape.

-> support_hub

=== request_privesc_guide ===
#speaker:agent_0x99
~ privesc_guide_hint_given = true
#give_item:lab-workstation:safetynet_field_guide_privilege_escalation

Sudo guide's in your kit. Check what you're allowed to run as root before you try anything clever.

-> request_privesc_guide_choices

=== request_privesc_guide_choices ===
+ [Thanks.]
    Misconfigured sudo is the commonest way up. Look for a program that can open a shell.
    -> support_hub

=== request_rfid_guide ===
#speaker:agent_0x99
~ rfid_guide_hint_given = true
#give_item:lab-workstation:safetynet_field_guide_rfid_cloning

Cloning guide's in your kit. Prox badges like theirs shout the same number at any reader that asks, and yours asks quietly.

-> request_rfid_guide_choices

=== request_rfid_guide_choices ===
+ [Thanks.]
    Get close, stay casual, and let the cloner do the talking.
    -> support_hub

=== request_recon_guide ===
#speaker:agent_0x99
~ recon_guide_hint_given = true
#give_item:lab-workstation:safetynet_field_guide_recon_network_mapping

Recon guide's on its way.

Map what's alive on that subnet before you touch anything. Then find out everything the research box is running, not just the website.

-> request_recon_guide_choices

=== request_recon_guide_choices ===
+ [Thanks.]
    Quick scan, clean notes, then go in.
    -> support_hub

// ===========================================
// CONFRONTATION ADVICE
// ===========================================

=== confrontation_advice ===
#speaker:agent_0x99
~ confrontation_advice_given = true

Go soft and, if he wants out, he gets the exit ENTROPY never offered: he works for us and his family stays whole.

{patricia_ko:
    Go hard and you hold him, and I call the police from a number that leads nowhere.
    We have no badge, so after that he's theirs.
- else:
    Go hard and you hold him, hand him to Patricia, and she calls the police.
    We have no badge, so after that he's theirs.
}

-> confrontation_advice_choices

=== confrontation_advice_choices ===
// Struggling run A (D1, M7): something to weigh, not an answer.
+ [Which do you recommend?]
    I won't choose for you.
    Soft gets us his network, if he means it. If he doesn't, we've put a liar back inside.
    Hard is certain tonight, and we learn nothing from him.
    If it turns into a fight, he's no fighter. Tap Punch and hold Block, bottom right, or press F and hold Q.
    Can't win? Get clear and ask for Security.
    -> support_hub

+ [I'll decide when I'm standing in front of him.]
    Good. Read the room when you get there.
    -> support_hub

// ===========================================
// MORAL SOUNDING BOARD (returnable)
// ===========================================

=== moral_sounding_board ===
#speaker:agent_0x99

// Phase 4 dialogue C1 (D5-7): HaX states the cost and doesn't preach; the
// Recruiter owns "he still chose" (m05_phone_recruiter.ink, final statement).
You know his reasons now. I won't tell you what he deserves.

Ask me what you want to ask.

-> moral_sounding_board_choices

=== moral_sounding_board_choices ===
// Pass 5 browser check N1: a chat parked here before the confrontation
// resumes here after it; the pre-fight answers no longer fit.
{final_choice != "": -> support_hub}
+ [Does knowing why change what he deserves?]
    Maybe it changes what's fair. It doesn't change the upload.
    -> support_hub

+ [What happens to people like him after this?]
    Depends on what you do tonight. Whichever way you go, Elena lives with it too.
    -> support_hub

+ [I don't know what I think yet.]
    You don't have to, until you're in front of him. Ask me again if it helps.
    -> support_hub

// ===========================================
// PASS 5 A2: THE CALL-IN (m04 extract_offer / extract_go)
// After the fate the player sweeps the vault and calls in here. Text first,
// choices in a text-free knot (phone reopen rule). extract_go sets
// mission_complete, which opens the debrief (closing_debrief_trigger
// mapping); the call-in task completes in the same batch.
// ===========================================

=== extract_call ===
// lint: call-knot
#speaker:agent_0x99
{not all_flags_in():
    Not yet. The research server isn't finished. All four flags in the drop-site, then I'll pull you out.
    #exit_conversation
    -> DONE
}
// DEBRIEF TRIM: one ending warning. The call-in task completes as the call opens
// (it is optional, so the ending check must not list it as open), and "Bring me in"
// carries #ending_check itself, so the player is asked once, not twice.
#complete_task:call_in_after_sweep
{envelope_taken and not found_pipeline_list and not envelope_posted and not recruiter_deal_accepted:
    You've got her envelope. Read it before I pull you out.
}
{not envelope_taken and not found_pipeline_list and not envelope_posted and not recruiter_deal_accepted:
    There's an envelope under the terminal keyboard nobody's opened.
}
{not found_upload_schedule:
    His upload schedule's still on the desk.
}
{not found_manifest:
    The package manifest's still there.
}
{found_pipeline_list and found_upload_schedule and found_manifest:
    You've read everything in that vault. Say when.
}
-> extract_choices

=== extract_choices ===
// lint: call-knot
+ [Bring me in. #ending_check]
    -> extract_go
+ [Not yet. I'm still looking.]
    // R2 (m5): left to die, he is still on the floor beside the desk.
    {final_choice == "combat_lethal":
        He's still on that floor. Ring me when you're done.
    - else:
        Then look. The vault's yours till someone notices.
    }
    #exit_conversation
    -> DONE

=== extract_go ===
// lint: call-knot
#speaker:agent_0x99
#set_global:mission_complete:true
~ mission_complete = true
Front entrance. Walk like you work there.
Thursday, nine o'clock. My office.
#exit_conversation
-> DONE

// ===========================================
// WHERE DO I STAND? (PASS 5 A6)
// The always-on fallback, replacing general_advice. It reads the night as
// it is and names the next step; first unmet step wins. Each step asks
// whether it is done (a pickup, a lift, a flag, a room), never how: Owen's
// clone, Halloran's spare or HaX's relay all count for the hallway, and
// the badge log counts as soon as it is in the kit. Until he is named, an
// aside gives the next step on the who.
// ===========================================

=== report_progress ===
#speaker:agent_0x99
// R3-2: the lethal twin comes first.
{
- final_choice == "combat_lethal" and not all_flags_in():
    The upload's dead and he's still on that floor. The research server isn't. All four flags, then call me.
- final_choice != "" and not all_flags_in():
    The upload's dead. The research server isn't. All four flags in the drop-site, then call me and I'll bring you in.
- final_choice == "combat_lethal":
    The upload's dead and the flags are in. He's still on that floor. Take what you need and call me.
- final_choice != "":
    It's done. The upload's dead and the flags are in.
    Sweep the vault if you haven't, then tell me to bring you in.
- torres_ko:
    Torres is down and nobody's decided what happens to him. Get back to the vault.
// Struggling run A (D1): mid-fight, or after a lost one.
- torres_hostile:
    Torres went for you in that vault. He's past talking.
    If he swings, tap Punch and hold Block, bottom right, or press F and hold Q. Face him squarely.
    Or get clear of him, then tell me to send Security. It'll cost us any chance of talking to him.
- torres_identified and not torres_print_collected:
    He's in the key vault, past the server room. The reader takes one of two prints, and his is on something in his office.
    {not office_card_obtained and not owen_ko:
        Owen's been told you can have the spare.
    }
- torres_identified:
    You've got his print. He's in the key vault, past the server room. Go and face him.
- not patricia_phone_available and not patricia_ko:
    Start with Patricia Morgan. Her office is off reception, on the east side.
- not server_badge_obtained and not server_hallway_entered and not server_room_entered:
    The server hallway wants a staff badge. Owen carries one on his lanyard in the open-plan, and your cloner reads it while he talks.
// Puzzle R1 (P5): whether the player is in, not how (a typed password counts).
- not server_password_obtained and not server_room_entered:
    {
    - not server_door_seen and not it_notice_read and server_hallway_entered:
        Try the server-room door. The notice beside it says who holds the password.
    - not server_door_seen and not it_notice_read:
        Get to the server-room door, off the server hallway. The notice beside it says who holds the password.
    - patricia_ko:
        Owen holds the server-room password and wants a reason for his log. He's had word from Security. Tell him.
    - else:
        // Puzzle R2 (R2-3): Patricia's sign-off only once Owen has refused (P6).
        {owen_refused_password:
            Owen wants a reason for his log. Patricia's incident log has one, or ask Patricia to sign it off.
        - else:
            Owen holds the server-room password and wants a reason for his log. Patricia's incident log has one.
        }
    }
- not server_room_entered:
    You've got the password. The server room is north of the server hallway.
// m17: once a later flag is in, do not send the player back to the lockbox.
- all_flags_in():
    All four flags are in. What's left is the name.
- (flag2_submitted or flag3_submitted or flag4_submitted) and not flag1_submitted:
    Flag 1 is still out. Map the subnet and find the handover note.
    {flag1_nudged:
        Not everything on a web server is linked from a page. Go looking for what isn't.
    }
    ~ flag1_nudged = true
- (flag2_submitted or flag3_submitted or flag4_submitted) and not flag2_submitted:
    You've got the admin login. The portal's upload flaw needs you logged in, and you are.
- (flag2_submitted or flag3_submitted or flag4_submitted) and not flag3_submitted:
    You're on the box. Find out whose files are on it.
    The portal login you found might work on the server too. Try it there.
- flag2_submitted or flag3_submitted or flag4_submitted:
    Root's the last door. Start with what that account is allowed to run.
- not flag1_submitted and not portal_login_found:
    You're on the research subnet. Map it, then find what IT left lying about on the portal.
    {flag1_nudged:
        Not everything on a web server is linked from a page. Go looking for what isn't.
    }
    ~ flag1_nudged = true
// VM integration (2026-11-10): the handover note points to the server
// room's on-call lockbox; the code is Owen's badge number (#4430).
- not portal_login_found:
    The handover note says the portal login card's in the on-call lockbox in the server room.
    The code's Owen's badge number. It's on his swipe log.
- not flag1_submitted:
    You've got the login card. You still want the handover note off the portal: map the subnet and find it.
    {flag1_nudged:
        Not everything on a web server is linked from a page. Go looking for what isn't.
    }
    ~ flag1_nudged = true
- not flag2_submitted:
    You've got the admin login. The portal's upload flaw needs you logged in, and you are.
- not flag3_submitted:
    You're on the box. Find out whose files are on it.
    The portal login you found might work on the server too. Try it there.
- not flag4_submitted:
    Root's the last door. Start with what that account is allowed to run.
- else:
    All four flags are in. What's left is the name.
}
// The who, until he's named. Not before Patricia: that step comes first.
{not torres_identified and final_choice == "" and (patricia_phone_available or patricia_ko):
    {
    - has_motive() and has_exfil():
        {patricia_ko:
            You have both halves of the case. Patricia's out of it, so give me the name.
        - else:
            You have both halves of the case. Give Patricia the name, in person or on her mobile.
        }
    // R2 (m4): only until the front-door reason has cleared her.
    - halloran_accused and not torres_suspected and not found_halloran_alibi:
        You put Halloran's name up, and the upload sped up when Security moved.
        {halloran_ko:
            Check it holds. Her desk in the lab may show where she was on the twenty-third.
        - else:
            Check it holds. Where was she on the twenty-third?
        }
    // Puzzle R1 (P1/D-D): the badge-log hints get more specific as the player
    // goes. The method itself comes only after a wrong reason, and giving it
    // sets door_log_hinted, which bars the early-naming reward.
    // Puzzle R2 (N2): the "in your kit, read it" rung is gone; a handed-over
    // or picked-up log fires its onRead before door_log_held is set.
    // Scenario design R1 (m5): she can't answer if she's knocked out.
    // MI1 (PX m05 C4 F1): once the vetting files are in, the Halloran rungs are a
    // step behind the player, so they fall through to the files rungs below.
    - found_door_log and halloran_ko and not found_halloran_alibi and not found_vetting_file and not found_ashworth_vetting and not torres_suspected:
        Halloran's in no state to answer. Her desk in the lab might.
    - found_door_log and not halloran_questioned and not found_halloran_alibi and not found_vetting_file and not found_ashworth_vetting and not torres_suspected:
        That log says Halloran's spare. Ask her who signs it out.
    - found_door_log and (halloran_questioned or found_halloran_alibi) and torres_reason_guessed and not torres_suspected:
        ~ door_log_hinted = true
        Her spare goes in at night. Look at who comes through the front door just before it.
    // Round 2 (2026-10-17, Lisa vaguer): with the files in hand, tie the
    // motive to a name on the log. Names nobody; the method stays the player's.
    // Fixes round 3 (2026-10-17, blind B finding 9): "One file fits" did the
    // last step for the student. It now waits for both files to be in the
    // notes (found_vetting_file and found_halloran_vetting, set by each file's
    // onRead) and for the gentler rung below to have been given on an earlier
    // ask. The engine has no "note opened in the Notepad" event, so "opened"
    // is "handed over"; the rung order is what holds it back.
    - found_door_log and found_vetting_file and found_halloran_vetting and files_hint_given and not torres_suspected:
        {heard_tin_story:
            You've got the files. Lisa's tin is for someone on that team with a sick wife and no cover.
            One file fits. Find that name on the badge log.
        - else:
            You've got the files. One of them owes money he hasn't declared. Find that name on the badge log.
        }
    // MI1 (PX m05 post-land C4 F1): Patricia's hand-over sets found_ashworth_vetting;
    // found_vetting_file waits for the read. Between the two, point at the folders.
    - found_door_log and found_ashworth_vetting and not found_vetting_file and not torres_suspected:
        Patricia's folders are in your notes. Read them, then go back to the badge log.
    - found_door_log and found_vetting_file and not torres_suspected:
        ~ files_hint_given = true
        You've got the files. Read them against what the team have told you about each other, then go back to the badge log.
    - found_door_log and not torres_suspected:
        {patricia_ko:
            You've got a pattern in the hallway badge log. Give me the name and the reason, or read her files. They're on her office floor.
        - else:
            You've got a pattern in the hallway badge log. Take it to Patricia, or ask her for the vetting files on the names in it.
        }
    - found_incident_log and not door_log_held and not torres_suspected:
        Patricia's log has a cryptography badge at 23:47. Owen keeps the reader logs. Ask him whose.
    - not found_incident_log and not door_log_held and not torres_suspected and not patricia_ko:
        For the who, start with the incident log on Patricia's desk.
    // R2 (m3): a log-reasoned suspicion with nothing else yet.
    - torres_suspected and not has_motive() and not has_exfil():
        You've a pattern on him, not a case. His office for why, then the vault past the server room for proof.
    - torres_suspected and not has_motive():
        It's leaving, and it's his. Now the why: what he keeps in his office, or Patricia's vetting files.
    - torres_suspected and not has_exfil():
        You know why he might. Now the proof it's leaving: the vault past the server room, or tie the manifest's badge to him.
    - server_password_obtained and not torres_suspected:
        The vault takes one of two prints, Halloran's or Torres'. Don't go hunting until you know whose door you'll be knocking on.
    }
}
-> report_progress_choices

=== report_progress_choices ===
+ [Right.]
    -> support_hub
