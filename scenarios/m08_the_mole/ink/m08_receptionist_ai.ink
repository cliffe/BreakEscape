// ================================================
// Mission 8: The Mole
// Standing ATHENA reception console - hints for the archives password and the safe (PASS 3: reads out neither)
// Speaker: ATHENA
// Entry knot: start
// ================================================


// Phase 4 dialogue C1 (D8-2): the m03/m07 quiet flag (re-entry line on a
// re-talk only), and met so a page reload doesn't replay the greeting.
VAR hub_quiet = false
VAR met = false
// M8-7 (12 Dec): the safe question opens once the story needs the safe
// (flag 2 points at it, or the door audit is read). Synced scenario globals.
VAR flag2_submitted = false
VAR found_badge_audit = false

=== start ===
{ met: -> hub }
~ met = true
ATHENA: Reception. How may I help you tonight, Agent? Discreetly, of course. Everything is discreet tonight.
-> back

=== back ===
~ hub_quiet = true
-> hub

=== hub ===
{ not hub_quiet:
    ATHENA: {&Reception. Still discreet.|Agent. How may I help?}
}
~ hub_quiet = false
+ [What can you tell me about the Security Archives?]
    ATHENA: The archive door takes a passphrase. Facilities set it, and facilities, being human, wrote it down somewhere they shouldn't.
    ATHENA: I may not read a passphrase aloud on Level Red. Facilities keep theirs on a note on the break-room coffee machine.
    -> back
+ { flag2_submitted or found_badge_audit } [What can you tell me about the Director's safe?]
    ATHENA: Policy says personal safes use a self-chosen code. Practice says everyone uses their own service number, and nobody has ever been made to fix it.
    ATHENA: I may not read you the Director's personnel file. I will observe that he signs his service number on every printout he requests.
    ATHENA: Someone left one of those in the operations-floor tray this evening.
    -> back
+ [What have you seen tonight, ATHENA?]
    ATHENA: Nobody has badged out of the building tonight. Everyone here since we went to Level Red is still inside.
    -> back
+ [That's all, thank you.]
    ATHENA: Of course. I'll log that you were here. I log everything now.
    #exit_conversation
    -> back
