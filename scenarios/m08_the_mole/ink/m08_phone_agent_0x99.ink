// ================================================
// Mission 8: The Mole - Agent HaX phone hub (THE HUB)
// Speaker: Agent HaX
// Entry knot: start
// Progress-gated support + per-stage VM hints + field guides.
// Mirrors m07's hub. Field guides delivered via #give_item:lab-workstation:<key>.
// ================================================

VAR player_name = "Agent 0x00"
VAR found_gitlist_vuln = false
VAR found_leaked_creds = false
VAR found_architect_comms = false
VAR found_drop_seal = false // VM integration 2026-11-10: read the Director's full Portland intercept (the drop's seal)
VAR found_access_logs = false
VAR badge_cloned = false
VAR mole_identified = false // Synced scenario global: set by Netherton's audit check, the flag-4 fallbacks, or hax_read_right here

VAR recon_guide_offered = false
VAR recon_guide_hint_given = false
VAR scanning_guide_offered = false
VAR scanning_guide_hint_given = false
VAR vulnanalysis_guide_offered = false
VAR vulnanalysis_guide_hint_given = false
VAR privesc_guide_offered = false
VAR privesc_guide_hint_given = false
VAR cyberchef_guide_offered = false
VAR cyberchef_guide_hint_given = false
VAR gitsecrets_guide_offered = false
VAR gitsecrets_guide_hint_given = false
VAR found_badge_audit = false
// PASS 5 (puzzle chains C1, F1): synced scenario global, set by HaX's
// server-room entry mapping; opens the box topic.
VAR server_room_entered = false

VAR first_call = true
VAR all_flags_submitted = false
VAR named_on_evidence = false // Synced scenario global: named from the door audit (Netherton then says the suite code aloud)
VAR suite_code_found = false // Synced scenario global: the suite code has been read (M8-7)
VAR fate_decided = false
VAR netherton_ko = false
// PASS 4 (fixes 1 and 2): the Director's card is cloned, after the interviews.
VAR netherton_card_taken = false
VAR netherton_card_cloned = false
// Playtest round: latched in the scenario when each suspect is interviewed or KO'd.
VAR vector_seen = false
VAR phantom_seen = false
VAR nightshade_seen = false
// PASS 5 (alignment B1): the naming hint ladder. Synced scenario globals; the
// ladder checks whether each step of the door-audit reading is done, never how.
VAR found_timeline = false
VAR found_access_logs_hint = false
VAR vector_audit_confirmed = false
VAR nightshade_audit_confirmed = false
VAR vector_ko = false
VAR nightshade_ko = false
VAR audit_misread = false
VAR audit_closed = false
// PASS 5 (alignment C2, J3, J5): the reading HaX takes when the Director is
// down, and the Director's warning at the first wrong name.
VAR asked_really = false
// MI3 (m08 minor): synced scenario global, the Director's reading (and with it the suite code) heard.
VAR heard_reading = false
// Synced scenario globals: the paper in the Director's safe is taken; ATHENA's avatar is down or hostile.
VAR found_nightshade_profile = false
VAR athena_ko = false
VAR athena_hostile = false
VAR named_by_hax = false // Synced scenario global: the door audit read to HaX
VAR audit_warned = false // Synced scenario global
// Case board (slice 3): the server's record of the reports, synced in as the eh_lodge handler's are.
VAR deduction_closed = false
VAR deduction_wrong_calls = 0
VAR deduction_outcome_agent_vector = ""
VAR deduction_outcome_agent_phantom = ""
VAR deduction_outcome_agent_nightshade = ""
// Design C1 (D1): punched and left standing (hostile for good). Synced scenario
// globals, latched with HaX's controls texts.
VAR netherton_hostile = false
VAR vector_hostile = false
VAR nightshade_hostile = false

// PASS 3 (impl review m5): start prints nothing after the first call, as in
// m07, so a reopen or a reload's preload adds no "Go ahead." message (E10).
=== start ===
{ first_call:
    ~ first_call = false
    -> first_call_text
}
-> hub

=== first_call_text ===
Line's open. Same as Portland, except this time the target wears a SAFETYNET lanyard, and I know all three names.
So I'm going to be very professional tonight. Bear with me.
-> hub

=== hub ===
// Design C1 (m12): newest topics first. The naming and the scene, then the
// ladder, the suite and the door logs, then the VM steps and the server room,
// then the guides and the exit. Conditions unchanged by the reorder.
// PASS 5 (alignment C2, J3): with the Director down, HaX hears the reading.
// Two of his four steps (the minute, the man); question and choices share a
// knot so a reopen asks the question again. Free to retry, as his are not:
// the KO is the cost (credits, debrief). Alignment C3 (K2): needs a clock
// source as well as the door, as the Director's reading does.
// Alignment C3 (K5): the audit-off-me reply is stale once he's down.
// Design C1 (D1): or the Director punched and left standing.
+ { (netherton_ko or netherton_hostile) and found_badge_audit and (found_timeline or found_access_logs_hint or found_access_logs) and not mole_identified } [I can name the leak.]
    #place_call:hax_read_1
    -> DONE
+ { mole_identified and not fate_decided and not asked_really } [It's really Nightshade.]
    ~ asked_really = true
    Yeah. It's really Nightshade.
    We did survival training together. He carried me two miles once.
    // Phase 4 dialogue C1 (D8-23): the m03 badge line, moved here from the clone text, after the naming.
    { netherton_card_cloned:
        He told you once it'd be our badge somebody clones. You cloned the Netherton Keycard tonight.
    }
    // Design C1 (m4): true before the flags are in (the room is empty) and after a reload mid-scene.
    {all_flags_submitted:{suite_code_found:Get in there.|Get the suite open first.} He's waiting at the table.|Finish the chain first.} I'll be fine. I'll be fine after.
    -> hub
+ { mole_identified and not all_flags_submitted } [Why isn't he in the interrogation room yet?]
    The Director wants all four flags through the relay first. Give Nightshade half a case and he'll take it apart.
    Get the rest of the box submitted.
    -> hub
// PASS 5 (B1): progress-gated ladder for the naming. Each tier is the first
// step not yet done: the audit, a clock, a confirmed row, then the reading.
// Design C1 (D1): "Director unavailable" is a KO or a punch that left him
// standing (netherton_hostile: he won't talk again tonight).
+ { not mole_identified and not audit_closed } [What does the Director need from me?]
    {
    - (netherton_ko or netherton_hostile) and not found_badge_audit:
        {netherton_ko:He's out cold|He won't hear it from you now}, so it's me you read it to.
        Read the door log, not the faces. The door audits are in the Security Archives.
    // PASS 5 (alignment C3, K2): the KO reading needs a clock source too.
    - (netherton_ko or netherton_hostile) and not (found_timeline or found_access_logs_hint or found_access_logs):
        You've got the door. Now the clock: when was the plan opened? My timeline's on the break-room table.
    - netherton_ko or netherton_hostile:
        {netherton_ko:He's out cold|He won't hear it from you now}, so it's me you read it to.
        Tell me who it is when you're sure.
    - not found_badge_audit:
        A name he can stand behind, and you haven't got one yet.
        Read the door log, not the faces. The door audits are in the Security Archives.
    - not (found_timeline or found_access_logs_hint or found_access_logs):
        You've got the door. Now you need the clock: when was the plan opened? My timeline's on the break-room table.
    // Design C1 (D1): both lab-door men down or hostile skips the confirmation, as in his audit_case.
    - not (vector_audit_confirmed or nightshade_audit_confirmed or ((vector_ko or vector_hostile) and (nightshade_ko or nightshade_hostile))):
        Door and clock. Ask the men who badge through the lab door. He'll want one of them to stand behind his own row.
    - audit_warned:
        He's warned you. One more miss and {found_access_logs:he reads it himself|he takes it off you, and the floor will know}. Every row against the minute. Who stayed inside?
    - else:
        Door, clock, a confirmed row. Take it to him. Read the door against the minute, not the man.
    }
    -> hub
+ { audit_closed and not netherton_ko and not netherton_hostile and not mole_identified } [The Director's taken the audit off me.]
    He has. He'll put the name to it himself once the box gives him its logs. Get root.
    And he's asking questions on the floor now, so don't expect anyone to stay surprised.
    -> hub
// PASS 3 (P4, R2-m3, R3-m12): the suite is a keypad. M8-7 (12 Dec): no
// suite question before the naming (the safe is ATHENA's topic until then);
// after it, the method, until the code has been read aloud (named_on_evidence)
// or the card is taken (suite_code_found). all_flags_submitted is NOT a gate: a
// player who named the mole after wrong calls never hears the code, so the
// topic must stay open however the flags came in (live walkthrough, game 24989).
// Phase 4 dialogue C1 (D8-22): retires once the fate is entered.
// MI3 (m08 minor): named on evidence, then the Director down before his reading gave the code.
+ { mole_identified and (not named_on_evidence or ((netherton_ko or netherton_hostile) and not heard_reading)) and not fate_decided and not suite_code_found } [How do I get into the interrogation suite?]
    Keypad, south of the Crypto Lab. The code's in the Director's office safe.
    His safe opens on his service number. He signs it on every personnel printout, and there's one in the ops-floor tray.
    -> hub
// PASS 3 (P5): the door audit and the lab's single door.
// MI3 (m08 minor): retires once he is named.
+ { not found_badge_audit and not mole_identified } [Where would the door logs be?]
    Security Archives, south of the ops floor. Facilities set the passphrase, and facilities write things down.
    Try the break room, round the coffee machine. You reach it through the Cryptography Lab.
    The lab has one door, so its log covers everyone who went in.
    -> hub
// PASS 5 (puzzle chains C1, F1): the VM ladder shows only the current step.
// The box topic opens on entering the server room and closes at flag 1 (the
// exposed repo); the flag-2 topic is the break-in and the history. Playtest
// 2026-11-11: flag 1 was told as the break-in; swapped to match the VM. The
// flag-2 topic covers the gap between flags 1 and 2. Wording follows the
// in-game framing (launcher, flag texts, guides): checked against SecGen
// 2026-10-16 (docs/agents/SECGEN_CLAIMS_CHECK.md): history, not stash.
+ { server_room_entered and not found_gitlist_vuln } [What am I looking at on this box?]
    A GitList instance our own team stood up and never patched.
    It shows the repository to anyone who asks, no login. Read what's on its front page. That's your first flag.
    And our first national embarrassment.
    -> hub
+ { found_gitlist_vuln and not found_leaked_creds } [I've read the repo. What next?]
    Break in. One crafted request to that browser gets you code execution with no login at all.
    Then read the history, not just the files. Git keeps what people meant to throw away.
    Whoever's account it is, they committed something they shouldn't have.{not gitsecrets_guide_hint_given: Git secrets guide's yours if you want it.}
    -> hub
// VM integration (2026-11-10): the account's home holds ENTROPY's dead drop,
// sealed. The seal is on the Director's full copy of the Portland intercept,
// in his safe. Once it has been read, HaX says to use it.
+ { found_leaked_creds and not found_architect_comms } [I've got credentials. Now what?]
    Log in properly with them. Whoever committed those thought no one would ever read that far.
    {found_drop_seal:
        If what you find in there is sealed, you've already got the seal. The intercept's routing trailer. Use it.
    - else:
        If what you find in there is sealed, the Director's had the key for nine days. The full Portland intercept, in his safe.
        {not found_nightshade_profile and not athena_ko and not athena_hostile:ATHENA knows how people here set their safes. Ask her.}
    }
    -> hub
+ { found_architect_comms and not found_access_logs } [The mail's real. How do I make it stick?]
    You need root. A user shell shows you the drop. Root shows you the logs, with the terminal and when the plan opened and closed.
    Their account has no sudo rights.
    The web service you first landed as has a sudo rule begging to be abused. Go back to your foothold and take it.
    -> hub
// Puzzle chains R1 browser (P1): retires once the player has been inside;
// every other step topic goes at its own step.
+ { not server_room_entered } [How do I get into the server room?]
    // Round 2: shorter, action first; the cloned branch says how to use the
    // saved card (after a reload the reader opens the cloner's menu).
    // PASS 5 (puzzle chains C1, m5): his card is MIFARE Classic with custom
    // keys (rfidCard), not the EM4100 of m04-m07; the all-three branch says so
    // before the clone, since the cloner needs the darkside attack.
    {
    - netherton_card_cloned:
        Reader's east of the ops floor. Open the cloner, pick the Netherton Keycard from Saved, emulate it.
        With the keys cracked, the reader can't tell a copy from his own card. Our top card, and it fell in half a minute.
    - netherton_card_taken or badge_cloned:
        Reader's east of the ops floor. You've already got what it wants.
    - netherton_ko:
        His keycard's on the floor beside him. Or the visitor printer at reception: a badge behind a facilities PIN. Facilities write PINs down.
    // Design C1 (D1): punched and left standing, he won't talk, so no clone.
    - netherton_hostile:
        He won't let you near him now. Try the visitor printer at reception. Facilities write PINs down.
    - vector_seen and phantom_seen and nightshade_seen:
        You've seen all three. Go back to the Director with the cloner on you and stand beside him while you talk.
        His keycard is MIFARE Classic with its own keys, not EM4100. Run the Darkside attack to crack the keys, then read it.
        Or the visitor printer at reception.
    - else:
        See all three suspects, then talk to the Director again.
        You clone a card by talking to its holder while you carry the cloner.
        Or try the visitor printer at reception. Facilities write their PINs down.
    }
    -> hub
// Round 2 (playtest): only while there is a guide on offer and not yet taken.
+ { (recon_guide_offered and not recon_guide_hint_given) or (scanning_guide_offered and not scanning_guide_hint_given) or (vulnanalysis_guide_offered and not vulnanalysis_guide_hint_given) or (cyberchef_guide_offered and not cyberchef_guide_hint_given) or (gitsecrets_guide_offered and not gitsecrets_guide_hint_given) or (privesc_guide_offered and not privesc_guide_hint_given) } [I need a field guide.] -> guides
+ [Nothing right now.]
    I'm here.
    #exit_conversation
    -> hub

=== hax_read_1 ===
// lint: call-knot
{ mole_identified:
    #exit_conversation
    -> DONE
}
// A reload while "Logging it." was on screen restarts the story with the server's record of the
// call but none of the globals the next knot sets, so the record decides where to go. A wrong call
// goes straight to hax_read_miss; a right one is offered again below (no second report).
{ deduction_wrong_calls >= 1 and not audit_misread: -> hax_read_miss }
Who opened the plan?
-> names

// Each name is a #verdict:report on a line of its own, then the outcome is read; the else branch has a
// line of its own because ink reads ahead past a tagged line. A name already called is hidden. A wrong
// report is on the case record (she cannot warn or take over); the names stay open for the next try.
= names
+ { deduction_outcome_agent_nightshade == "right_guilty" } [Nightshade.]
    -> hax_read_right
+ { deduction_outcome_agent_vector == "" and deduction_outcome_agent_nightshade == "" } [Vector.]
    Logging it. #verdict:report:agent_vector
    { deduction_outcome_agent_vector:
    - "wrong_guilty": -> hax_read_miss
    - else: Hold on.
    }
    -> hax_read_1.names
+ { deduction_outcome_agent_phantom == "" and deduction_outcome_agent_nightshade == "" } [Phantom.]
    Logging it. #verdict:report:agent_phantom
    { deduction_outcome_agent_phantom:
    - "wrong_guilty": -> hax_read_miss
    - else: Hold on.
    }
    -> hax_read_1.names
+ { deduction_outcome_agent_nightshade == "" } [Nightshade.]
    Logging it. #verdict:report:agent_nightshade
    { deduction_outcome_agent_nightshade:
    - "right_guilty": -> hax_read_right
    - "wrong_guilty": -> hax_read_miss
    - else: Hold on.
    }
    -> hax_read_1.names
+ [Not yet.]
    Take your time. I'm not going anywhere.
    #exit_conversation
    -> DONE

=== hax_read_miss ===
// lint: call-knot
#set_global:audit_misread:true
That's a miss, and it's on the record. Who was still inside that lab when the plan opened?
-> hax_read_1.names

=== hax_read_right ===
// lint: call-knot
~ mole_identified = true
~ named_by_hax = true
#complete_task:name_the_mole
#set_global:named_by_hax:true
#set_global:mole_identified:true
// Burst fix (1220): one bubble for what the audit says, then the timed text gives the next step.
// The old "I'll put it..." and "You finish the chain." repeated what those texts and the scene show.
In at 10:15, out at 11:43. Vector was gone by 10:32, and Phantom was on a plane. That's Nightshade. I trained with him. #verdict_close
// Kept on the punched-and-standing route only: it is the cost of hitting him, said where it lands.
{ not netherton_ko:
    I'll put it in front of the Director myself. He won't take it from you tonight.
}
#exit_conversation
-> DONE

// PASS 3 (P1): text knot, then a choices-only knot, so a phone re-navigation
// (which lands on the knot that owns the choices, E10/E13) replays nothing.
=== guides ===
Course. Which one.
-> guides_menu

=== guides_menu ===
+ { recon_guide_offered and not recon_guide_hint_given } [Recon and network mapping.]
    Map before you shoot. #give_item:lab-workstation:m08_recon_field_guide
    ~ recon_guide_hint_given = true
    -> guides_menu
+ { scanning_guide_offered and not scanning_guide_hint_given } [Scanning and exploitation.]
    Fingerprint the service, then hit the GitList flaw. #give_item:lab-workstation:m08_scanning_field_guide
    ~ scanning_guide_hint_given = true
    -> guides_menu
+ { gitsecrets_guide_offered and not gitsecrets_guide_hint_given } [Secrets in git history.]
    Credentials in commit history. Classic. Read the log, every commit of it. #give_item:lab-workstation:m08_gitsecrets_field_guide
    ~ gitsecrets_guide_hint_given = true
    -> guides_menu
+ { cyberchef_guide_offered and not cyberchef_guide_hint_given } [Decoding with CyberChef.]
    Last layer first. You know this one. #give_item:lab-workstation:m08_cyberchef_field_guide
    ~ cyberchef_guide_hint_given = true
    -> guides_menu
+ { vulnanalysis_guide_offered and not vulnanalysis_guide_hint_given } [Vulnerability analysis.]
    Know why the flaw works before you lean on it. #give_item:lab-workstation:m08_vulnanalysis_field_guide
    ~ vulnanalysis_guide_hint_given = true
    -> guides_menu
+ { privesc_guide_offered and not privesc_guide_hint_given } [Privilege escalation.]
    The sudo route to root. #give_item:lab-workstation:m08_privesc_field_guide
    ~ privesc_guide_hint_given = true
    -> guides_menu
+ [That's all.]
    -> hub
