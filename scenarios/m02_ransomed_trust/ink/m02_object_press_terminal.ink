// ===========================================
// PRESS TERMINAL -- Mission 2: Ransomed Trust
// Break Escape - Physical Exposure Decision
//
// The player physically acts to expose or suppress the hospital's negligence.
// Located in the conference room -- the scene of the board's original budget decision.
// Replaces the secondary_decision from the ransom terminal.
// ===========================================

EXTERNAL player_name()

// Synced from globalVars. The exposure decision is the LAST act of the mission
// and setting mission_complete here launches the debrief -- so the terminal must
// stay locked until BOTH gates clear:
//   backdoor_fully_exploited -> the technical investigation is done (full flag
//     chain: SSH -> ProFTPD -> database -> Ghost's operational log). The evidence
//     package can't be authenticated without it.
//   ransom_decision_made     -> the emergency itself has been resolved at the
//     recovery console.
// Without these a player can pick into the conference room early, release the
// evidence, and skip the entire technical mission.
VAR backdoor_fully_exploited = false
VAR flag_proftpd_submitted = false // Synced scenario global: Ghost's deployment log (flag 2) is in at the drop-site
VAR ransom_decision_made = false

// The release decision itself. mission_complete and exposed_hospital are set together by
// do_upload / do_stay_quiet, so mission_complete doubles as "the decision has been made".
// Both are also set locally (~) so the read-only outcome knot is right in the same session,
// before the next globalVars sync.
VAR mission_complete = false
VAR exposed_hospital = false
VAR relay_decision_sent = false // Synced scenario global: the send or the no-send has run; the close (and the ending) is still to come
VAR relay_pointer_moot = false // Synced scenario global: HaX's timed relay pointer is no longer needed
VAR ghost_deal_broken = false // Synced scenario global: set when the player keeps the bundle in after taking Ghost's deal

// Phase 6 (low-risk): the base package below is always transmitted (the debrief's
// exposed-path lines assume it went out, so it stays fixed). These optional pieces of
// corroborating evidence are added to the transmission only if the player actually
// found them, so a thorough investigation visibly sends a fuller case without changing
// the base outcome or requiring a debrief rewrite.
VAR lore_zds_invoice_found = false
VAR lore_ghosts_manifesto_found = false
VAR insider_asset_exposed = false

// Pass 4: if the inside asset was never named, Reeves confronts the player here and
// HIS scene sets mission_complete as it closes; this terminal sets awaiting_ambush
// instead. Setting both in one pass used to start the debrief on top of the ambush.
VAR insider_identified = false
VAR insider_confronted = false
VAR night_security_supervisor_ko = false
VAR awaiting_ambush = false
// Playtest loop round 1 (B13)
VAR ghost_deal_accepted = false

// S10b: the ward-status block reads what the restore choice and the ward cost. All are synced
// from globalVars when the terminal opens. The route is read from paid_ransom, ghost_keys_used
// and slow_path_window_open (escrow alone); anything else past the decision is the combined restore.
VAR paid_ransom = false
VAR ghost_keys_used = false
VAR slow_path_window_open = false
VAR ward_recovering = false
VAR restore_aftermath_shown = false
// Impl review R1 finding 1: Ghost's strike on Ward 3 (bed2_ward_busy, from the pump hijack to
// the reset, the arrest and the revive) holds the relay, so the mission cannot end mid-strike.
VAR bed2_ward_busy = false
VAR bed4_manually_stabilised = false
VAR patient_bed4_deceased = false
VAR bed2_arrested = false
VAR bed2_arrest_known_at_decision = false
VAR bed2_warning_seen = false
VAR patient_bed2_deceased = false
VAR bay_b_cr_death = false // Synced scenario global: PX part B M9, combined route's first Bay B death

// Bed 2's fate is settled (she will die, whatever the timer's global says) when she had arrested
// before the choice, the console showed the escrow warning, and the choice was not a fast restore.
// The debrief and the credits use the same test, so all three agree. ward_recovering is the
// guard: a player who read the escrow tile and then chose a faster route is not counted.
=== function bed2_settled_dead ===
~ return patient_bed2_deceased or (bed2_arrest_known_at_decision and bed2_warning_seen and not ward_recovering)

// S10c: set on every way out of the decision menu, so the run after #exit_conversation does not
// type the ward status into the closing thread. A reopen re-runs decision_menu with the flag clear
// and shows the status as it is now (the phone shows only the lines that changed).
VAR menu_quiet = false

// Reopen fix: the two confirm screens are not resting knots of their own. A reopen resumes at the
// knot that owns the saved choices, so confirm_upload / confirm_stay_quiet used to own them and a
// changed global sent the reopen home to `start` with a different menu. The choices all live in
// decision_menu now; `pending` says which confirm is on screen ("", "upload", "quiet"), is part of
// the saved state, and decision_menu prints the matching warning on every pass.
VAR pending = ""
// Which confirm's full warning has been printed (m28): a reopen or a re-run on the same confirm
// shows only its header line, so the warning is never printed twice. Cleared when a confirm opens.
VAR warned = ""

=== start ===
#speaker:computer

// Decision already made: read-only outcome, never the decision menu again.
{mission_complete:
    -> decision_recorded
}
{awaiting_ambush:
    -> ambush_backstop
}
{relay_decision_sent:
    -> sent_awaiting_close
}
{not backdoor_fully_exploited or not flag_proftpd_submitted:
    -> relay_locked_investigation
}
{bed2_ward_busy:
    -> relay_locked_ward
}
{not ransom_decision_made:
    -> relay_locked_incident
}
{not restore_aftermath_shown:
    -> relay_locked_aftermath
}

ST. CATHERINE'S EMERGENCY COMMS RELAY · 02:58 major incident declared to region · 03:10 ambulances diverted · 03:40 two transfers requested, none taken

Loaded from the security consultant's evidence, ready to send as one bundle:
- Board email on liability and Gary Whitlock
- FY2024 Budget Report (backup appliance replacement deferred, MRI approved)
- Gary Whitlock's seven warnings, May to November
- Incident record: how the attackers got in and how the wards are being recovered
{lore_zds_invoice_found or lore_ghosts_manifesto_found or insider_asset_exposed:Also loaded: {lore_zds_invoice_found:The Zero Day Syndicate invoice. }{lore_ghosts_manifesto_found:The attackers' statement of intent. }{insider_asset_exposed:The inside man named, Graham Reeves, badge SC-4471.}}

One send, to the whole incident list: 43 other trusts and 14 press contacts. Each gets the whole bundle. A send cannot be recalled.

#set_global:relay_pointer_moot:true
-> decision_menu

// What the restore choice cost, read at the top of decision_menu: on the first open, and again on
// a reopen (the phone re-runs decision_menu when a global changed), so it is never stale. Only
// reached once ransom_decision_made (the incident gate in start), so it never shows a half-made choice.
// Bed 2 says "died" only once the world has her dead (patient_bed2_deceased, about 20 s after the
// Bed 4 window); a settled fate before that reads as failing, as the ops board does.
=== ward_status ===
~ temp escrow = slow_path_window_open and not ward_recovering
~ temp bed4 = ""
~ temp bed2 = ""
{escrow:
    {patient_bed4_deceased:
        ~ bed4 = "Ward 3 Bed 4: died"
    - else:
        {bed4_manually_stabilised:
            ~ bed4 = "Ward 3 Bed 4: on manual ventilation"
        - else:
            ~ bed4 = "Ward 3 Bed 4: ventilator out of sync, nurse needed"
        }
    }
}
{
- patient_bed2_deceased:
    ~ bed2 = "Ward 3 Bed 2: died"
- bed2_settled_dead():
    ~ bed2 = "Ward 3 Bed 2: failing on paper obs, not expected to recover"
- bed2_arrested:
    ~ bed2 = "Ward 3 Bed 2: post-arrest, holding"
}
{ghost_keys_used or paid_ransom:
    WARD STATUS · Bay B: 1 died before monitoring returned, family present · 1 stable on returned monitoring
- else:
    {escrow:
        WARD STATUS · Bay B: 2 deteriorating, families called · Renal: one dialysis line failing, renal team called
    - else:
        {bay_b_cr_death:
            WARD STATUS · Bay B: 1 died, 1 not expected to recover, family present
        - else:
            WARD STATUS · Bay B: 2 deteriorating, families called
        }
    }
}
{bed4 != "" and bed2 != "":
    {bed4} · {bed2}
- else:
    {bed4}{bed2}
}
->->

// ===========================================
// GATES: the investigation must be complete AND the incident resolved
// before the evidence package will authenticate for release
// ===========================================

=== relay_locked_investigation ===
#speaker:computer

EMERGENCY COMMS RELAY

>>> INCIDENT STATEMENT LOCKED <<<

Incident record incomplete. Cause of outage: NOT ESTABLISHED.

Diverts and transfer requests still go out. No statement goes to the trusts or the press until the record says how the attackers got in.

{backdoor_fully_exploited and not flag_proftpd_submitted:
    The lockbox code is in. Ghost's Deployment Log is not filed yet.

    It sits in the same folder on the backup server. Submit it at the drop-site.
- else:
    The security consultant's findings from the backup server complete the record.
}

-> relay_locked_investigation_choices

// No DONE: a finished story would leave the terminal with no choices on reopen. Stepping
// away re-enters start, so the gates are re-checked against the current globals.
// Round 3 (resting-knot rule): a reopen after flag 4 resumes HERE, at the knot that
// owns the saved choice, so this knot re-checks its own gate and goes back to start.
// Pass 4 dialogue: stepping away rests here too, not at start, so the locked screen
// isn't printed into the thread again on every exit (playtest confirm3, game 1438).
=== relay_locked_investigation_choices ===
{(backdoor_fully_exploited and flag_proftpd_submitted) or mission_complete:
    -> start
}
+ [Step away from the relay.]
    #exit_conversation
    -> relay_locked_investigation_choices

=== relay_locked_ward ===
#speaker:computer

>>> INCIDENT STATEMENT ON HOLD <<<

Ward 3 has an emergency in progress.

No statement goes out while it is. The relay opens again once the ward is stable.
-> relay_locked_ward_choices

// Re-checks the hold on a reopen: back to start once Ward 3 is clear.
=== relay_locked_ward_choices ===
{not bed2_ward_busy or mission_complete:
    -> start
}
+ [Step away from the relay.]
    #exit_conversation
    -> relay_locked_ward_choices

=== relay_locked_incident ===
#speaker:computer

>>> INCIDENT STATEMENT ON HOLD <<<

Cause on record. The incident desk has logged no restore.

No statement goes out until the incident desk logs a restore under way.
-> relay_locked_incident_choices

=== relay_locked_incident_choices ===
{ransom_decision_made or mission_complete:
    -> start
}
+ [Step away from the relay.]
    #exit_conversation
    -> relay_locked_incident_choices

=== relay_locked_aftermath ===
#speaker:computer

>>> INCIDENT STATEMENT ON HOLD <<<

Restore started. The incident desk is taking a report from every ward.

No statement goes out until the ward status is logged here. That takes about a minute.

This screen does not refresh while it is open. Step away from the relay, wait a minute, then open it again.
-> relay_locked_aftermath_choices

// Re-checks the hold on a reopen: back to start once the ward report is in.
=== relay_locked_aftermath_choices ===
{restore_aftermath_shown or mission_complete:
    -> start
}
+ [Step away from the relay.]
    #exit_conversation
    -> relay_locked_aftermath_choices

=== decision_menu ===
// The same gates as start: this knot owns every choice the terminal offers, so a reopen that
// re-runs it must land where start would (a decision made elsewhere, or a gate not yet clear).
{mission_complete:
    -> decision_recorded
}
{awaiting_ambush:
    -> ambush_backstop
}
{relay_decision_sent:
    -> sent_awaiting_close
}
{not backdoor_fully_exploited or not flag_proftpd_submitted:
    -> relay_locked_investigation
}
{bed2_ward_busy:
    -> relay_locked_ward
}
{not ransom_decision_made:
    -> relay_locked_incident
}
{not restore_aftermath_shown:
    -> relay_locked_aftermath
}
// The warning goes first, then the status. The full warning prints once per confirm; a reopen or
// a re-run on the same confirm shows its header and the one fact that cannot be undone (kept in case
// the earlier thread is not on screen after a reload), plus any status line that has changed (m28).
{
- pending == "upload" and warned != "upload":
    ~ warned = "upload"
    -> confirm_upload ->
- pending == "upload":
    CONFIRM SEND? A send cannot be recalled. #speaker:computer
- pending == "quiet" and warned != "quiet":
    ~ warned = "quiet"
    -> confirm_stay_quiet ->
- pending == "quiet":
    CONFIRM: SEND NOTHING? The bundle is cleared and cannot be reloaded. #speaker:computer
}
{menu_quiet:
    ~ menu_quiet = false
- else:
    -> ward_status ->
}

+ {pending == ""} [Send it. The trusts and the press get everything.]
    ~ pending = "upload"
    ~ warned = ""
    ~ menu_quiet = true
    -> decision_menu

+ {pending == ""} [Send nothing. It stays inside the hospital.]
    ~ pending = "quiet"
    ~ warned = ""
    ~ menu_quiet = true
    -> decision_menu

+ {pending == ""} [I'll step away from the relay for now.]
    // Back to the menu (not DONE) so reopening offers the decision again.
    ~ menu_quiet = true
    #exit_conversation
    -> decision_menu

+ {pending == "upload"} [Confirmed. Send it all.]
    ~ pending = ""
    -> do_upload

+ {pending == "quiet" and not ghost_keys_used} [Confirmed. Keep it internal.]
    ~ pending = ""
    -> do_stay_quiet

+ {pending == "quiet" and ghost_keys_used} [Confirmed. Keep it internal, and break my word to Ghost.]
    ~ pending = ""
    -> do_stay_quiet

+ {pending != ""} [Not yet. I've people to see first.]
    ~ pending = ""
    ~ menu_quiet = true
    #exit_conversation
    -> decision_menu

// ===========================================
// UPLOAD PATH
// ===========================================

// Tunnel: the warning, printed by decision_menu while `pending` is "upload".
=== confirm_upload ===
#speaker:computer

CONFIRM SEND?

// R4 m9: the send warning is already on screen from decision_menu; this confirm does not print it again.
Gary Whitlock's warnings become public.
{insider_asset_exposed:
    The inside man's name goes out with them.
}
It goes out in your name.
->->

=== do_upload ===
#speaker:computer

SENDING...

[SENT] Board email -- Board Chair to Legal
[SENT] FY2024 Budget Report -- backup appliance deferral vs MRI approval
[SENT] Gary Whitlock's warnings -- 7 sent, 0 acted on
[SENT] Incident record -- how the attackers got in
{lore_zds_invoice_found:[SENT] Zero Day Syndicate invoice -- who sold the attackers this hospital}
{lore_ghosts_manifesto_found:[SENT] The attackers' own statement of intent, with the deaths they planned for}
{insider_asset_exposed:[SENT] Inside man named -- Graham Reeves, badge SC-4471, requested the fire drills}

SENT. Trust network: delivered to 43. Replies: none yet. Press list: delivered to 14.

#complete_task:decide_hospital_exposure
~ exposed_hospital = true
#set_global:exposed_hospital:true
~ relay_decision_sent = true
#set_global:relay_decision_sent:true
-> sent_awaiting_close

// ===========================================
// SUPPRESS PATH
// ===========================================

// Tunnel: the warning, printed by decision_menu while `pending` is "quiet".
=== confirm_stay_quiet ===
#speaker:computer

CONFIRM: SEND NOTHING?

The trusts get no incident statement and no cause. They keep tonight's diverts and transfer requests. The press list gets nothing.

The board email, the budget report and Gary Whitlock's warnings stay inside the hospital.

The bundle is cleared from this relay and cannot be reloaded.
->->

=== do_stay_quiet ===
#speaker:computer

Nothing sent.

{ghost_keys_used:
    > RELAY SESSION INTERRUPTED
    > A DEAL IS A DEAL. -- GHOST
    > SESSION RESTORED
    > ALERT: PHARMACY DISPENSING SERVER RE-ENCRYPTED
    > Pharmacy is back on paper.
    ~ ghost_deal_broken = true
    #set_global:ghost_deal_broken:true
    #set_global:ghost_pharmacy_relocked:true
}

#complete_task:decide_hospital_exposure
~ exposed_hospital = false
#set_global:exposed_hospital:false
~ relay_decision_sent = true
#set_global:relay_decision_sent:true
-> sent_awaiting_close

// The send or the no-send has run. Nothing prints here, so a reopen shows only what changed;
// the one choice is the close, and its ending check lets the player keep going instead.
=== sent_awaiting_close ===
+ {insider_identified or insider_confronted or night_security_supervisor_ko} [Close the relay. #ending_check]
    -> close_decision
// Walk-out route: no ending question here. The ambush runs first, and the debrief's ending check
// asks after the last scene. This condition must match close_decision's exactly.
+ {not (insider_identified or insider_confronted or night_security_supervisor_ko)} [Close the relay.]
    -> close_decision
// "Keep going" on the ending check leaves this thread open, so there is a way out that does not
// end the mission: step away, finish the optional objectives, and come back to close.
+ [Step away. I've more to do first.]
    #exit_conversation
    -> sent_awaiting_close

// Either finish the mission here, or hand the ending to Reeves' ambush.
=== close_decision ===
#set_global:relay_closed:true
{insider_identified or insider_confronted or night_security_supervisor_ko:
    ~ mission_complete = true
    #set_global:mission_complete:true
- else:
    ~ awaiting_ambush = true
    #set_global:awaiting_ambush:true
}
#exit_conversation
-> outcome_idle

// Backstop: the ambush was due but never ran (a reload between the two, say).
// The man on the post has gone; the mission ends here.
=== ambush_backstop ===
~ mission_complete = true
The supervisor's post beside the relay is empty. Whoever stood here has gone.
#set_global:insider_asset_escaped:true
#set_global:mission_complete:true
-> outcome_idle

// ===========================================
// AFTER THE DECISION: read-only. No path here reaches DONE, so the terminal always has a
// choice to show on reopen.
// ===========================================

=== decision_recorded ===
#speaker:computer

Incident statement: DECIDED. The decision is on record and cannot be changed.

{exposed_hospital:
    Status: SENT. The 43 other trusts and the 14 press contacts have the whole bundle.
- else:
    Status: NOT SENT. The trusts were given no cause. The evidence stays inside the hospital.
}

-> outcome_idle

=== outcome_idle ===
+ [Read the send record.]
    -> decision_recorded
+ [Close the relay.]
    #exit_conversation
    -> outcome_idle
