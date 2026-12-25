// ================================================
// Mission 1: First Contact - Agent 0x99 Phone Support
// Tutorial Guidance & Event Reactions
// Provides help, hints, and contextual support
// ================================================

VAR lockpick_hint_given = false
VAR ssh_hint_given = false
VAR linux_hint_given = false
VAR sudo_hint_given = false
VAR cyberchef_hint_given = false
VAR cyberchef_guide_hint_given = false
VAR field_guide_hint_given = false
VAR lockpicking_guide_hint_given = false
VAR first_contact = true
VAR operation_shatter_reported = false

// Engine-written call variables (phone calls plan 2.11); only first_ring reads them
VAR call_answer_seconds = 0
VAR call_is_callback = false

// External variables
VAR player_name = "Agent 0x00"
VAR current_task = ""
VAR talked_to_maya = false
VAR revealed_informant = false // Synced scenario global: Maya has said she sent the tip
VAR talked_to_kevin = false
VAR discussed_operation = false

// Mission completion state (set by game engine)
VAR derek_confronted = false
VAR entropy_reveal_read = false
VAR ssh_flag_submitted = false
VAR linux_flag_submitted = false
VAR sudo_flag_submitted = false
VAR launch_code_submitted = false
VAR player_aborted_attack = false
VAR player_launched_attack = false
VAR m01_derek_sending = false // Synced scenario global: Derek is typing the launch code (the bar is filling)
VAR m01_derek_code_in = false // Synced scenario global: Derek's code is in and the countdown has started
VAR launch_timed_out = false // Synced scenario global: the countdown reached zero
VAR ready_for_debrief = false
VAR m01_debrief_offered = false
VAR m01_abort_call_done = false
VAR abort_noted = false // Her thread has acknowledged the abort (when her call after it went unanswered)

// Closing debrief variables
VAR final_choice = ""
VAR objectives_completed = 0
VAR lore_collected = 0
VAR found_casualty_projections = false
VAR found_target_database = false
VAR maya_identity_protected = true
VAR kevin_choice = ""
VAR kevin_protected = false
VAR security_audit_completed = false
VAR audit_correct_answers = 0
VAR audit_wrong_answers = 0

// NPC casualty tracking
VAR kevin_ko = false
VAR sarah_ko = false
VAR maya_ko = false

// Kevin false-evidence confrontation
VAR framing_evidence_seen = false
VAR derek_office_locked_seen = false

// New variables for moral choice tracking
VAR kevin_accused = false
VAR contingency_file_read = false
// Saved flags: stitch visit counts reset on reload, VARs do not
VAR framing_contingency_briefed = false
VAR framing_planted_briefed = false

// Game world state — set by engine via globalVars
VAR has_lockpick = false
VAR server_room_entered = false
VAR derek_office_entered = false
VAR derek_cabinet_opened = false
VAR cabinet_hint_given = false
VAR whiteboard_cipher_seen = false
VAR password_list_found = false
VAR cyberchef_guide_offered = false
VAR field_guide_offered = false
VAR priv_esc_guide_offered = false
VAR priv_esc_guide_hint_given = false
VAR priv_esc_guide_requested = false
VAR cyberchef_guide_requested = false
VAR lockpicking_guide_offered = false

// ================================================
// START: PHONE SUPPORT
// ================================================

=== start ===
{first_contact:
    ~ first_contact = false
    -> first_call
}
{not first_contact:
    -> support_hub
}

// ================================================
// FIRST CALL (Orientation)
// ================================================

=== first_call ===
// Her thread has no opening message: the first ring is her introduction.
-> support_hub

// ================================================
// FIRST RING (incoming call, first entry to the main office)
// Teaches Answer / Decline with nothing at stake, and gives the
// texts a reason. Reached only by the ring mapping on agent_0x99.
// ================================================

=== first_ring ===
// lint: call-knot
#speaker:agent_0x99

{
    - call_is_callback: You rang back. Good habit.
    - call_answer_seconds > 10: Took your time. Fine, nothing's on fire yet.
    - else: You're in.
}

#set_global:m01_first_ring_done:true
One test call before it's texts only.

A contractor on the phone is nothing. A contractor overheard talking to me is the end of your cover.

So, quiet, deniable. Message me the moment you're stuck and I'll walk you through it.

+ [Understood. Texts it is.]
    Good. Off you go.
    #exit_conversation
    -> DONE
+ [What if I need you fast?]
    Then you message me fast. I'm on the thread the whole way. Go.
    #exit_conversation
    -> DONE

// ================================================
// AFTER THE ABORT (incoming call, a few seconds after OPERATION SHATTER: ABORTED)
// A short call before the debrief, so the abort does not just end in silence.
// Reached only by the attack_aborted ring mapping on agent_0x99.
// ================================================

=== after_abort ===
// lint: call-knot
#speaker:agent_0x99
#set_global:m01_abort_call_done:true

Stay put. I'm sending a team to secure the servers.

They'll be a while, so finish up in there.

+ [Understood. I'll be here.]
    {
    - operation_shatter_reported:
        Good. Well done. Call me when you're ready for the debrief.
    - entropy_reveal_read:
        #set_global:m01_report_asked_after_abort:true
        Good. Well done. Report Operation Shatter to me first, then we'll debrief.
    - else:
        Good. Well done. Now read that archive in the server room. You'll need it for the debrief.
    }
    #exit_conversation
    -> DONE
+ {operation_shatter_reported} [Debrief now #ending_check]
    #set_global:start_debrief_cutscene:true
    #exit_conversation
    -> END

// ================================================
// SUPPORT HUB (General Help)
// ================================================

=== support_hub ===
#speaker:agent_0x99
// Her call after the abort was missed or declined: her next words still show she knows. Once only.
{player_aborted_attack and not player_launched_attack and not launch_timed_out and not m01_abort_call_done and not abort_noted:
    ~ abort_noted = true
    The abort went through. Good work.
}

// The debrief waits for the report: the player has to tell SAFETYNET what ENTROPY planned first.
+ {entropy_reveal_read and operation_shatter_reported and player_aborted_attack and not player_launched_attack} [Operation Shatter resolved, I'm ready for debrief #ending_check]
    #set_global:start_debrief_cutscene:true
    #exit_conversation
    -> END
+ {entropy_reveal_read and operation_shatter_reported and player_launched_attack and ready_for_debrief} [It went through. I'm ready to report. #ending_check]
    #set_global:start_debrief_cutscene:true
    #exit_conversation
    -> END
// Only once the archive is read: Maya's tip gives the name, not the plan the report goes on to describe (PX leg 9).
+ {entropy_reveal_read and not operation_shatter_reported} [Shatter is fake emergency alerts to millions. They expect people to die.]
    -> report_operation_shatter
+ {contingency_file_read and kevin_choice == "" and not framing_contingency_briefed and not kevin_ko} [Derek's framing Kevin. What do I do?]
    -> framing_evidence_briefing.contingency
+ {framing_evidence_seen and not contingency_file_read and kevin_choice == "" and not framing_planted_briefed} [These files point at Kevin. Do I trust them?]
    -> framing_evidence_briefing.planted
+ {derek_office_locked_seen and not derek_office_entered} [Derek's office is locked, how do I get in?]
    -> event_derek_office_locked
// Guide requests sit below the story options, so a skimming player meets the plot first.
+ {lockpicking_guide_offered and not lockpicking_guide_hint_given} [Send me the lockpicking field guide]
    -> request_lockpicking_guide
+ {field_guide_offered and not field_guide_hint_given} [Send me the Linux field guide]
    -> request_field_guide
+ {priv_esc_guide_offered and not priv_esc_guide_hint_given and not sudo_flag_submitted} [I need the privilege escalation guide]
    -> request_priv_esc_guide
+ {derek_office_entered and not derek_cabinet_opened and not cabinet_hint_given} [Derek's computer and cabinet both want a code. Any ideas?]
    -> cabinet_help
+ {has_lockpick and not derek_office_entered and not lockpick_hint_given} [Lockpicking guidance]
    -> lockpick_help
+ {server_room_entered and not ssh_flag_submitted and not ssh_hint_given} [SSH brute force help]
    -> ssh_help
+ {ssh_flag_submitted and not linux_flag_submitted and not linux_hint_given} [Linux navigation tips]
    -> linux_help
+ {linux_flag_submitted and not sudo_flag_submitted and not sudo_hint_given} [Privilege escalation guidance]
    -> sudo_help
+ {whiteboard_cipher_seen and not cyberchef_hint_given} [How do I decode these notes?]
    -> cyberchef_help
+ {cyberchef_guide_offered and not cyberchef_guide_hint_given} [Send me the CyberChef decoding guide]
    -> request_cyberchef_guide
+ [What now?]
    -> what_now
+ [Got any general advice?]
    -> general_advice
+ [I'm good for now]
    Copy that. I'm a message away.
    #exit_conversation
    -> support_hub

// ================================================
// DEREK'S FILING CABINET (opt-in hint, never states the code)
// ================================================

=== cabinet_help ===
~ cabinet_hint_given = true

People like Derek reuse what they know by heart.

Look at what's lying around his office. A date that matters to him might open more than one lock.

+ [Nothing in his office has a date on it.]
    Then try the break room. People bin the personal stuff they'd rather not keep on the desk.
    -> support_hub
+ [Got it, thanks]
    Copy that.
    -> support_hub

// ================================================
// LOCKPICKING HELP
// ================================================

=== lockpick_help ===
~ lockpick_hint_given = true

Apply tension first. Only one pin binds at a time. The one that binds is lit yellow.

Hold to lift it. Let go the moment it lines up with the shear line and turns green. Hold too long and it overpicks.

+ [Any other tips?]
    If a pin overpicks, release tension and start again. There's no timer.
    -> support_hub
+ [Got it, thanks]
    Copy that.
    -> support_hub

// ================================================
// SSH BRUTE FORCE HELP
// ================================================

=== ssh_help ===
~ ssh_hint_given = true

SSH brute force uses Hydra to test password lists against login prompts.

The key is knowing the username and using good password lists. 

Command format: hydra -l username -P passwordlist.txt target ssh

+ [What if I don't have a password list?]
    Start with the office. People write passwords down, and someone here will have.
    -> support_hub
+ [What if I don't have a username?]
    It's Derek's account you are trying to access. The login name is derek, all lower case.
    -> support_hub
+ [Thanks, that helps]
    Good luck. Message me if you hit a wall.
    -> support_hub

// ================================================
// LINUX NAVIGATION HELP
// ================================================

=== linux_help ===
~ linux_hint_given = true

Linux navigation basics: ls lists files, cd changes directory, cat reads files.

Check the home directory first. User files, hidden configs: look for .bashrc, .ssh, personal directories.

Hidden files start with a dot. Use ls -la to see them.

+ [Where should I look for flags?]
    Home directories, user documents, sometimes hidden in config files. Explore methodically.
    -> support_hub
+ [Got it]
    Good. Keep me posted.
    -> support_hub

// ================================================
// PRIVILEGE ESCALATION HELP
// ================================================

=== sudo_help ===
~ sudo_hint_given = true

Privilege escalation means gaining access to other accounts or higher permissions.

Try "sudo -l" to see what sudo permissions you have. Some accounts allow switching users.

Command: sudo -u otherusername bash gives you a shell as that user.

+ [What if I don't have sudo access?]
    Check for misconfigured files, world-writable directories, or SUID binaries. But for this mission, sudo works.
    -> support_hub
+ [Thanks]
    Any time. Keep moving.
    -> support_hub

// ================================================
// CYBERCHEF DECODING HELP
// ================================================

=== cyberchef_help ===
~ cyberchef_hint_given = true

You've found encoded notes. Decode them in CyberChef, or with the command-line tools on the Kali desktop.

// Only reached once there is something to decode (whiteboard_cipher_seen gates the hub choice).
// Nudge, not a location: the tool is among Patricia's things. She is named, as the player may not have met her yet.
No CyberChef yet? Patricia Wells, the manager they fired, was digging into Derek before she went. See what she left behind.

{
- cyberchef_guide_hint_given:
    The CyberChef guide has the steps.
- else:
    For the base64 one: drag "From Base64" into the recipe. Paste the text and it decodes instantly.

    For the one where the letters look scrambled but word lengths are right, that could be ROT13. Drag "ROT13" into the recipe.
}

+ [Got it]
    Good hunting.
    -> support_hub

// ================================================
// LOCKPICKING GUIDE REQUEST
// ================================================

=== request_lockpicking_guide ===
~ lockpicking_guide_hint_given = true
#set_variable:lockpicking_guide_requested=true
#give_item:lab-workstation:safetynet_field_guide_lockpicking

I've uploaded the lockpicking field guide to your secure terminal.

Covers pin tumbler mechanics, tension control, and how to read pin feedback. Light pressure: if you're forcing it, ease off.

+ [Thanks, I'll use it]
    Good. Work the pins one at a time.
    -> support_hub
+ [Understood]
    The guide covers the rest. Patience is the technique.
    -> support_hub

// ================================================
// FIELD GUIDE REQUEST
// ================================================

=== request_field_guide ===
~ field_guide_hint_given = true
#set_variable:field_guide_requested=true
#give_item:lab-workstation:safetynet_field_guide_ssh_basics

I'm uploading the SSH and Linux basics manual to your secure terminal right now.

You've got Linux fundamentals, SSH bruteforce with Hydra, and the filesystem navigation you need once you're inside their server.

The manual is in your inventory. Reference it whenever you need it.

+ [Thanks, this will help]
    Good luck in there. Tell me if you hit anything unexpected.
    -> support_hub
+ [I appreciate the support]
    That's what I'm here for. Now go dark and finish this.
    -> support_hub

// ================================================
// PRIVILEGE ESCALATION GUIDE REQUEST
// ================================================

=== request_priv_esc_guide ===
~ priv_esc_guide_hint_given = true
#set_variable:priv_esc_guide_requested=true
#give_item:lab-workstation:safetynet_field_guide_priv_escalation

I've uploaded the privilege escalation guide to your secure terminal.

Once you've got SSH access, use it to check sudo permissions and move into the target account cleanly.

Read it when you hit the wall on the remote system.

+ [Thanks, I'll use it]
    Good. Keep pressure on the target account and message me if you need a steer.
    -> support_hub
+ [Understood]
    Stay sharp. The next step is always the one that gets you closer to the archive.
    -> support_hub

=== request_cyberchef_guide ===
~ cyberchef_guide_hint_given = true
#set_variable:cyberchef_guide_requested=true
#give_item:lab-workstation:safetynet_field_guide_encoding_decoding_cyberchef

I'm uploading the CyberChef decoding guide now.

+ [Thanks, I'll use it]
    Good. Decode carefully, then move.
    -> support_hub
+ [Understood]
    Keep it simple: identify, decode, verify.
    -> support_hub

// ================================================
// GENERAL ADVICE
// ================================================

=== general_advice ===
Ask away.
// Not once the device is used (abort, launch or timeout): the opening advice is stale by then.
{not talked_to_maya and not (player_aborted_attack or player_launched_attack or launch_timed_out):
    Gather evidence, find the operatives, and keep innocent casualties to zero.

    Most people at Viral Dynamics are legitimate employees. We want ENTROPY, not collateral damage.
}

+ {not entropy_reveal_read} [How do I know who's ENTROPY?]
    Evidence correlation. Look for encrypted communications, connections to known cells, suspicious behaviour.
    -> support_hub
+ {entropy_reveal_read} [Who's ENTROPY?]
    {
    - launch_timed_out and not derek_confronted:
        It was Derek. He's still loose: deal with him.
    - player_aborted_attack or player_launched_attack:
        It was Derek. Focus on wrapping up.
    - derek_confronted:
        It was Derek. Now stop the launch.
    - else:
        It's Derek. Focus on stopping the launch.
    }
    -> support_hub
+ {revealed_informant and not maya_ko} [What about Maya?]
    Protect her. She's the informant who brought this to us. Don't expose her unless absolutely necessary.
    -> support_hub
+ [Understood]
    Good. Stay sharp.
    -> support_hub

=== what_now ===
{player_aborted_attack:
    ~ abort_noted = true
}
{
- launch_timed_out and not derek_confronted:
    Derek's still loose. Deal with him.
- m01_derek_code_in and not derek_confronted:
    The clock's running. Get that device off Derek.
- m01_derek_sending and not derek_confronted:
    Stop Derek before he finishes typing.
- launch_timed_out and not ready_for_debrief:
    Enter the authorisation code from the shatter account on the device. Then report to me.
- (player_aborted_attack or player_launched_attack) and operation_shatter_reported:
    It's done. Call me for the debrief when you're ready.
- (player_aborted_attack or player_launched_attack) and not entropy_reveal_read:
    It's done, but you can't report yet. Read the ENTROPY archive in the server room first.
- player_aborted_attack or player_launched_attack:
    It's done. Report Operation Shatter first.
// Derek knocked out before the archive and the shatter account: the device still needs that account's code.
- derek_confronted and not entropy_reveal_read and not sudo_flag_submitted:
    Derek's down. You still need the abort code, and that's on the server.
// Archive read (SSH) but the shatter account not reached: the same code is still needed.
- derek_confronted and not sudo_flag_submitted:
    Derek's dealt with. The abort code's in the shatter account. Get it, then use the launch device.
- derek_confronted:
    Derek's dealt with. Use the launch device to abort Shatter.
- entropy_reveal_read and not operation_shatter_reported:
    Report what the archive showed first, here in this thread. Then go after Derek.
- entropy_reveal_read:
    You've got the proof. Confront Derek.
// Server room open, no drop-site flag yet: the task bar is still on Derek's office (it opens on
// "Unlock Derek's computer"), so she points there too. How to get in stays behind cabinet_help.
// His computer's files read means he's past the computer: she no longer names it.
- server_room_entered and not ssh_flag_submitted and not linux_flag_submitted and not sudo_flag_submitted:
    {
    - contingency_file_read or framing_evidence_seen:
        Finish with Derek's office. Then the Kali terminal in the server room.
    - else:
        Search Derek's office first, starting with his computer. Then the Kali terminal in the server room.
    }
- server_room_entered:
    Read what's in that encrypted archive in the server room. That's what puts Derek away.
- else:
    Derek's our lead suspect. We need proof before you go near him. <>
    {
    - not talked_to_kevin and not kevin_ko:
        Start with Kevin in IT.
    - not derek_cabinet_opened:
        Search his office, then get into the server room.
    - else:
        The proof's in the server room.
    }
}
-> support_hub

// ================================================
// REPORT OPERATION SHATTER DISCOVERY
// ================================================

=== report_operation_shatter ===
#unlock_task:inform_safetynet_operation_shatter

So that's Shatter. {revealed_informant:Maya's tip|The tip} only gave us the name.

They worked out how many people it would kill, and signed it off anyway.

// Reported after the device was used: the goal below would order a stop that is already over.
{player_aborted_attack or player_launched_attack: -> shatter_reported_after_device}

~ operation_shatter_reported = true
#complete_task:inform_safetynet_operation_shatter
{derek_confronted:
    Don't let those messages go out.
- else:
    Stop Derek before those messages go out.
}

#exit_conversation
-> support_hub

=== shatter_reported_after_device ===
~ operation_shatter_reported = true
~ abort_noted = true
#complete_task:inform_safetynet_operation_shatter
#set_global:m01_reported_after_device:true
{player_aborted_attack and not player_launched_attack and not launch_timed_out:
    And you stopped it before a single alert went out. This goes straight to the top.
- else:
    And those alerts went out. Everything you've just told me goes into the response.
}
{not ready_for_debrief: -> what_now}
Debrief's ready when you are.
+ [I'm ready now. #ending_check]
    #set_global:start_debrief_cutscene:true
    #exit_conversation
    -> END
+ [Give me a minute.]
    Take your time. Text me when you're ready.
    #exit_conversation
    -> support_hub

// ================================================
// EVENT: DEREK OFFICE DOOR ATTEMPT (LOCKED)
// ================================================

=== event_derek_office_locked ===
#speaker:agent_0x99

That's Derek's office, locked tight.

// Holding picks: no hunt for one. Kevin knocked out: he is not a lead (nothing here says his picks can be taken off him).
{
- has_lockpick:
    You've got picks. Use them on the door.
- kevin_ko:
    You'll need a way in. A lockpick would do the trick.

    Or there might be a spare key somewhere. Poke around the other offices.
- else:
    You'll need a way in.

    A lockpick would do the trick. Kevin in IT might be able to help with that.

    Or there might be a spare key somewhere. Poke around the other offices.
}

+ [Got it, I'll find a way in]
    #exit_conversation
    -> support_hub
+ {not has_lockpick and not kevin_ko} [Where exactly is Kevin?]
    IT room, east side of the main office. You'll need the PIN to get in. Check around for maintenance notes.
    + + [Got it]
        #exit_conversation
        -> support_hub

// ================================================
// FRAMING EVIDENCE BRIEFING (player asks about Derek's frame-up of Kevin)
// ================================================

=== framing_evidence_briefing ===
= planted
~ framing_planted_briefed = true
#speaker:agent_0x99

Read those files carefully, {player_name}. Not just the content, the details around it.
Who filed what. Who signed off. Whether the headers actually match what they claim to be.

+ [Understood.]
    #exit_conversation
    -> support_hub
+ [What am I looking for exactly?]
    Inconsistencies. Someone in the wrong role doing something outside their remit. A timestamp that doesn't add up. Authentication data the system itself has flagged.
    + + [Understood. I'll look again.]
        #exit_conversation
        -> support_hub

= contingency
~ framing_contingency_briefed = true
#speaker:agent_0x99

{
- derek_confronted:
    Tell him now, before our teams go through those systems.
    The forged logs name him, and they'll arrest whoever the logs name.
- else:
    Warn him, or leave it for the investigators.
    Leave it, and he's arrested the moment we move on Derek. He'd be cleared, in time.
    If you warn him, keep it quiet. If he panics, Derek notices.
}

+ [Understood.]
    #exit_conversation
    -> support_hub

// ================================================
// CLOSING DEBRIEF - Mission Complete
// ================================================

=== closing_debrief ===
// lint: call-knot
// The debrief choices open the debrief directly. This call stays only because a saved game
// can be parked here (and the scenario still lists it under "call").
#speaker:agent_0x99
#set_global:m01_debrief_offered:true

{
    - player_launched_attack:
        I saw. Stay on the line, we'll do the debrief now.
    - else:
        Good work in there. Let's go through it.
}

+ [Go ahead. #ending_check]
    #set_global:start_debrief_cutscene:true
    Right. From the top.
    #exit_conversation
    -> END
// The call has only this one choice: the ending check that follows it offers "Keep going", which
// hangs up (the phone must not stay open over the player) and resets the call to the home knot.
// The hub's "ready for debrief" choice (sticky) is still there, so the player can get the
// debrief once they have finished up.
