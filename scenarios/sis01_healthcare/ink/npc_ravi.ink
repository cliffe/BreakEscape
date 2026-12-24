// ===========================================
// NPC: Ravi Anand (Information Security Manager)
// Scenario: Northgate Hospital
// Role: SIEM and VPN context (poses the question, does not give the answer);
//       IT security sign-off for network isolation; the missed alerts
// ===========================================

// Global variables managed by scenario - declared locally here and updated by game engine
VAR siem_escalated = false
VAR vpn_anomaly_identified = false
VAR network_isolated = false
VAR network_isolation_authorised = false
VAR backup_restore_initiated = false
VAR backup_reinfected = false // Synced scenario global: the restore ran before the cut, and the attacker got into it
VAR clinical_eng_authorised = false // Synced scenario global: David has signed (npc_david)
VAR drug_library_restored = false
VAR nas_scan_requested = false
VAR nas_integrity_checked = false

VAR ravi_trust = 0
VAR ravi_met = false
VAR hub_quiet = false
VAR topic_siem = false
VAR topic_vpn = false
VAR topic_isolation = false
VAR siem_followup = false
VAR asked_missed = false
VAR incident_timeline_read = false
VAR asked_mfa_exemption = false
VAR gave_itsec_code = false
VAR bypassed_reported = false
VAR post_iso_done = false
VAR asked_across = false
VAR asked_nas = false
VAR asked_stopping = false
VAR asked_cut_now = false

// Global reads: siem_escalated, vpn_anomaly_identified, network_isolated
// Global writes: itsec_authorised

// ===========================================
// ENTRY
// ===========================================

=== start ===
#complete_task:meet_ravi
#unlock_task:access_siem
#unlock_task:vpn_anomaly
{
- network_isolated and not gave_itsec_code and not bypassed_reported:
    -> bypassed_isolation
- network_isolated and network_isolation_authorised and not post_iso_done:
    -> post_isolation
- network_isolated:
    // Round R3 (RAV3-1): a late talk after the restore has started.
    {
    // The backup console takes one decision a game: a lost restore is redone by his team.
    - backup_reinfected:
        Ravi Anand: We're isolated, but too late for that restore. We still don't know how far they got.
    - backup_restore_initiated:
        Ravi Anand: We're isolated, and the restore's running. Now we find out how far they got.
    - else:
        Ravi Anand: We're isolated. The restore's next, and Helen has the backup console.
    }
    -> hub
- siem_escalated and vpn_anomaly_identified and not gave_itsec_code:
    #complete_task:brief_ravi
    // Round R3 (RAV3-6): both consoles done before the player ever spoke to him.
    {not ravi_met:
        ~ ravi_met = true
        Ravi Anand: You're the response team? You've been through the SIEM and the VPN log already. Good.
    }
    -> give_itsec_code
- ravi_met:
    -> hub
}
~ ravi_met = true
Ravi Anand: You're the response team? Good. I've been on my own with this for nine hours, and I'm not signing an isolation off my own triage.
Ravi Anand: The SIEM, our security alert log, is on my laptop. Only clean machine in here.
* [Tell me what you know.]
    -> siem_briefing
* [What's stopping you isolating?]
    ~ asked_stopping = true
    Ravi Anand: Our procedure. Anything that big needs two sign-offs: mine for IT security, and David Osei's for clinical safety.
    Ravi Anand: David's in the incident room, through there.
    Ravi Anand: And I want the SIEM triaged before either of us signs.
    -> siem_briefing
* [Why not cut the link now? It's still spreading.]
    ~ asked_cut_now = true
    Ravi Anand: I can't sign that alone. Cut the wrong link and we take down systems the wards are still using.
    Ravi Anand: SIEM first. Then we decide.
    -> siem_briefing


// ===========================================
// BYPASSED ISOLATION — player severed without sign-off
// ===========================================

=== bypassed_isolation ===
~ bypassed_reported = true
Ravi Anand: There you are. You cut the enterprise link before I'd signed anything.
Ravi Anand: You needed both of us. It's in the procedure.
* [I had to act fast. It was spreading.]
    Ravi Anand: I was right here. Five minutes, that's all it needed.
    Ravi Anand: Pull the wrong link blind and Sarah loses kit she's still using. David would've known which.
    ~ ravi_trust -= 5
    #influence_decreased
    Ravi Anand: This goes in the incident report.
    -> hub
* [I didn't know I needed your sign-off.]
    Ravi Anand: Then that's a training gap. The map tells you to get both sign-offs first.
    ~ ravi_trust -= 5
    #influence_decreased
    Ravi Anand: It's going in the review as a gap in the procedure. Your name's not on it.
    -> hub
* [It came out the same either way.]
    Ravi Anand: This time.
    ~ ravi_trust -= 10
    #influence_decreased
    Ravi Anand: Next time it might not.
    -> hub


// ===========================================
// SIEM AND VPN (the question, not the answer)
// ===========================================

=== siem_briefing ===
~ topic_siem = true
Ravi Anand: The SIEM's mostly migration noise. Look for anything that only makes sense if someone's moving through on purpose.
Ravi Anand: And there's a login on our remote link, the VPN, that I don't like. Log terminal, over there.
+ [What's wrong with the VPN login?]
    -> vpn_briefing
+ [I'll start on the SIEM.]
    -> hub

=== vpn_briefing ===
~ topic_vpn = true
{vpn_anomaly_identified:
    Ravi Anand: You've found it. That's our way in: a contractor account with no MFA, no second check at login. We knew about that one.
- else:
    Ravi Anand: A contractor account, yesterday morning. It doesn't behave the way that contractor does.
}
-> hub


// ===========================================
// IT SECURITY SIGN-OFF
// ===========================================

=== give_itsec_code ===
{
- gave_itsec_code:
    Ravi Anand: You've got my form. Get David's, then confirm both at the network map.
- not siem_escalated:
    Ravi Anand: I'm not signing until the SIEM's been properly triaged.
- not vpn_anomaly_identified:
    Ravi Anand: We still don't know how they got in. Check the VPN log first.
- else:
    // Blind playtest S3/S7: brief_ravi used to complete only in start, which a re-talk
    // never reaches (it resumes in hub), so "Investigate the Attack" never ticked and
    // nothing pointed the player at David. Complete it here, where the briefing happens.
    #complete_task:brief_ravi
    Ravi Anand: SIEM and VPN, both done. That's enough for me.
    ~ gave_itsec_code = true
    // The note's wording is picked as it is handed over, so the flag is set before the give
    {network_isolated:
        #set_global:itsec_signed_after_cut:true
        #give_item:notes
        #set_global:itsec_authorised:true
        #complete_task:ravi_signoff
        Ravi Anand: Here's the change form. I'm signing it after the cut, and I'll tell anyone who asks. It's in your notes.
    - else:
        #give_item:notes
        #set_global:itsec_authorised:true
        #complete_task:ravi_signoff
        Ravi Anand: Here's the change form, signed. It's in your notes.
    }
    // Minors pass: a player who only flags the VPN login never meets the phishing half. A lead, not the answer.
    {not asked_missed and not incident_timeline_read:
        Ravi Anand: One thing still bothers me. How did his password get out? My draft timeline's on the desk. Start at the top.
    }
    {
    - network_isolated and not clinical_eng_authorised:
        Ravi Anand: David Osei has to sign for his side as well. He's in the incident room, through that door.
    - network_isolated:
        Ravi Anand: David's signed for his side, so the record's complete.
    - clinical_eng_authorised:
        Ravi Anand: You've got David's already, so confirm both at the network map.
    - else:
        Ravi Anand: Now David Osei. He's in the incident room, through that door. Get his sign-off, then confirm both at the network map.
    }
}
-> hub


// ===========================================
// POST-ISOLATION (person-chat on authorised isolation)
// ===========================================

=== post_isolation ===
~ post_iso_done = true
Ravi Anand: That's us cut. Nothing else crosses from enterprise to clinical.
// Reading pass C34a: the two pump branches became one line; the VLAN line is David's.
Ravi Anand: Cutting the link doesn't undo anything already pushed to the pumps.
+ [What's next?]
    -> whats_next
+ [How did they get across in the first place?]
    ~ asked_across = true
    Ravi Anand: Stolen contractor password on the VPN. After that, our own exception rules let them through.
    -> hub


// Blind playtest S3: "What's next?" was lost if the player picked the other
// post-isolation question first. It now lives in its own knot, offered from hub too.
=== whats_next ===
{
- backup_reinfected:
    Ravi Anand: They encrypted the last restore, so my team has to do it again. After that, how they got in, so they can't do it twice.
- backup_restore_initiated:
    Ravi Anand: The restore's running. After that, how they got in, so they can't do it twice.
- else:
    Ravi Anand: The restore. Helen has the backup console in the incident room.
    {not nas_integrity_checked:
        Ravi Anand: If you're thinking of our NAS, ask me first. I'd want to scan it.
    }
}
-> hub


// ===========================================
// THE NAS SNAPSHOTS (blind playtest: arguable backup choice)
// The NAS is the fast way back, but the attacker had domain admin while the
// last snapshots were taken. Ravi's scan makes Sunday's snapshot usable on the
// backup console (nas_integrity_checked, via a timer); it checks only for what
// they already know about.
// ===========================================

=== nas_question ===
~ asked_nas = true
Ravi Anand: Monday's snapshots, no. He had domain admin, control of every account, from mid-afternoon, and his backdoor's in every one of those.
Ravi Anand: Sunday night's might be clean. I can scan it for the attacker's tools we already know. It takes a few minutes.
Ravi Anand: It can't find anything new, mind. And Monday's records are gone with it. The wards would key a day back in from paper.
+ [Scan it.]
    ~ nas_scan_requested = true
    #set_global:nas_scan_requested:true
    Ravi Anand: On it. I'll shout when it's done.
    -> hub
+ [Not yet.]
    Ravi Anand: Fine. Without the scan I won't sign the NAS off for a restore.
    -> hub


// ===========================================
// REPEATABLE HUB
// ===========================================

=== hub ===
{
- network_isolated and not gave_itsec_code and not bypassed_reported:
    -> bypassed_isolation
- network_isolated and network_isolation_authorised and not post_iso_done:
    -> post_isolation
}
{hub_quiet:
    ~ hub_quiet = false
- else:
    Ravi Anand: {&Yeah?|What's up?|Go on.|Tell me.|Mm?|Quick one?}
}
+ {siem_escalated and vpn_anomaly_identified and not gave_itsec_code} [I need your sign-off.]
    -> give_itsec_code
+ {siem_escalated and not vpn_anomaly_identified and not siem_followup} [I've escalated the SIEM alerts. What next?]
    ~ siem_followup = true
    Ravi Anand: So that's how they moved. How did they get in, though? Try the VPN log.
    -> hub
+ {post_iso_done} [What's next?]
    -> whats_next
// A first-visit question that was not picked stays on offer until it is used (regress 11 Dec).
+ {not asked_stopping and not gave_itsec_code and not network_isolated} [What's stopping you isolating?]
    ~ asked_stopping = true
    Ravi Anand: Our procedure. Anything that big needs two sign-offs: mine for IT security, and David Osei's for clinical safety.
    Ravi Anand: David's in the incident room, through there.
    -> hub
+ {not asked_cut_now and not gave_itsec_code and not network_isolated} [Why not cut the link now? It's still spreading.]
    ~ asked_cut_now = true
    Ravi Anand: I can't sign that alone. Cut the wrong link and we take down systems the wards are still using.
    { not siem_escalated:
        Ravi Anand: SIEM first. Then we decide.
    }
    -> hub
+ {not asked_nas and not backup_restore_initiated} [Can we trust the NAS backups?]
    -> nas_question
+ {asked_nas and not nas_scan_requested and not backup_restore_initiated} [Scan the NAS snapshot after all.]
    ~ nas_scan_requested = true
    #set_global:nas_scan_requested:true
    Ravi Anand: Right. A few minutes.
    -> hub
+ {post_iso_done and not asked_across} [How did they get across in the first place?]
    ~ asked_across = true
    Ravi Anand: Stolen contractor password on the VPN. After that, our own exception rules let them through.
    -> hub
+ {siem_escalated and not asked_missed} [Did any of this show up before last night?]
    ~ asked_missed = true
    Ravi Anand: Yesterday. That PowerShell alert on finance workstation forty-seven first fired at about ten to nine, just after someone opened a phishing email. It sat in a queue we'd stopped reading.
    Ravi Anand: Six weeks of migration noise. I'd stopped reading it properly.
    -> hub
+ {vpn_anomaly_identified and not asked_mfa_exemption} [Why didn't contractor accounts need MFA?]
    ~ asked_mfa_exemption = true
    Ravi Anand: Because we accepted it. NetSol said MFA broke their tools. We put it on the register. Low likelihood, medium impact, my name as owner.
    Ravi Anand: Review every six months. Nobody did. Including me.
    -> hub
+ {not topic_siem and not siem_escalated} [What am I looking for on the SIEM?]
    -> siem_briefing
+ {not vpn_anomaly_identified and not topic_vpn} [What's wrong with the VPN login?]
    -> vpn_briefing
+ {not vpn_anomaly_identified and topic_vpn} [Remind me about the VPN login.]
    -> vpn_briefing
+ {not topic_isolation} [What does isolating actually do?]
    ~ topic_isolation = true
    Ravi Anand: Cuts the link between enterprise and clinical. Whatever's on our side can't spread any further into the wards.
    Ravi Anand: Costs them, mind. The pump console goes dark. Ask David what else it hurts.
    -> hub
+ [I'll leave you to it.]
    Ravi Anand: Right. I'll be here.
    ~ hub_quiet = true
    #exit_conversation
    -> hub
