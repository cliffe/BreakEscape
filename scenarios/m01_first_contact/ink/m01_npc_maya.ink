// ================================================
// Mission 1: First Contact - Maya Chen (Informant)
// Located in Maya's Office
// She is the informant who contacted SAFETYNET
// ================================================

VAR influence = 0
VAR met_maya = false
VAR revealed_informant = false
VAR warned_about_derek = false
VAR discussed_operation = false
VAR asked_about_patricia = false
VAR maya_away = false
VAR maya_settled = false
// Saved flag: choice visit counts reset on reload, VARs do not
VAR maya_evidence_asked = false
// Local: a choice already answered this, so it is not asked or said again
VAR maya_launch_told = false
VAR maya_tip_named = false
// Synced global: set when Patricia's notes are taken
VAR doc_patricia_notes = false

// Global variable synced from scenario: set once the launch device is aborted or fired
VAR ready_for_debrief = false
// Synced scenario globals: the launch went out (pressed, or the countdown ran out)
VAR player_launched_attack = false
VAR launch_timed_out = false
// A29: talk_to_maya stays locked until Kevin is met (including a KO). Catch-up mapping
// completes it later if Maya was already talked to.
// Synced scenario globals: the confrontation with Derek is over; the code is in and the countdown started
VAR derek_confronted = false
VAR m01_derek_code_in = false
VAR talked_to_kevin = false
VAR m01_kevin_met = false
// Saved flags: she has reacted to Derek being dealt with, and to how the launch ended
VAR maya_derek_said = false
VAR maya_end_said = false
// Saved flag: the player told her they launched it
VAR maya_blames_player = false

// ================================================
// START: FIRST MEETING
// ================================================

=== start ===
#set_variable:talked_to_maya=true
{not met_maya:
    Maya Chen: Oh! You startled me. You're the... IT contractor, right? The security auditor?
    -> first_meeting
}
{met_maya:
    {maya_away: -> not_here}
    // R4: once she has revealed herself the wary first-meeting line is stale; she is past asking if it is safe.
    // Once Derek is dealt with or the launch has ended, hub opens on her reaction (once each); these are the chats after it.
    {
    - not revealed_informant and derek_confronted and not maya_derek_said:
        ~ maya_derek_said = true
        Maya Chen: I heard about Derek. Is it safe to talk now?
    - not revealed_informant:
        Maya Chen: Is it safe to talk? #delivery: low and wary
    - ready_for_debrief or launch_timed_out:
        {maya_end_said and (maya_derek_said or not derek_confronted):
            {player_launched_attack or launch_timed_out:
                Maya Chen: Another alert just came through. #delivery: strained
            - else:
                Maya Chen: I keep checking my phone, and there's still nothing. Good.
            }
        }
    - derek_confronted:
        {maya_derek_said:
            Maya Chen: Have you stopped it yet?
        }
    - else:
        Maya Chen: Anything new? Keep your voice down. #delivery: low, glancing at the door
    }
    -> hub
}

// ================================================
// NOT HERE (she is away from her office)
// ================================================

=== not_here ===
{not maya_away: -> hub}
Maya Chen: Is it safe to talk? #delivery: low and wary
+ [Not here. I'll come to your office.]
    #exit_conversation
    // -> DONE, as the other goodbyes: -> hub came straight back here and left this line as the reopen recap.
    -> DONE

// ================================================
// FIRST MEETING
// ================================================

=== first_meeting ===
// Engine robustness audit (m01-m08): the met flag is set in each opening choice, not
// before the opening, so an Esc and a reload at these choices bring the opening back
// instead of skipping to the hub.
+ [That's right. I'm reviewing security systems]
    ~ met_maya = true
    Maya Chen: Are you really here for a security audit? Or are you here because of my message?
    -> reveal_check
+ [You seem nervous]
    ~ met_maya = true
    ~ influence += 1
    # influence_increased
    Maya Chen: I have reason to be. Things aren't what they seem here.
    -> reveal_check

// ================================================
// REVEAL CHECK
// ================================================

=== reveal_check ===
+ [What message?]
    ~ maya_tip_named = true
    Maya Chen: The tip. To SAFETYNET. About Operation Shatter.
    Maya Chen: If you don't know what I'm talking about, forget I said anything. #delivery: guarded, backing off
    + + [I'm from SAFETYNET]
        ~ revealed_informant = true
        {talked_to_kevin or m01_kevin_met:
            #complete_task:talk_to_maya
        }
        ~ influence += 5
        # influence_increased
        Maya Chen: Thank god. I was starting to think no one would come. #delivery: relieved
        -> informant_reveal
    + + [I'm here to stop it.]
        ~ revealed_informant = true
        {talked_to_kevin or m01_kevin_met:
            #complete_task:talk_to_maya
        }
        ~ influence += 5
        # influence_increased
        Maya Chen: Then listen. We don't have long. #delivery: urgent, low
        -> informant_reveal
+ [SAFETYNET sent me]
    ~ revealed_informant = true
    {talked_to_kevin or m01_kevin_met:
        #complete_task:talk_to_maya
    }
    ~ influence += 5
    # influence_increased
    Maya Chen: Finally. I've been waiting for weeks. #delivery: with a long exhale, relieved
    -> informant_reveal

// ================================================
// INFORMANT REVEAL
// ================================================

=== informant_reveal ===
{not maya_tip_named:
    Maya Chen: I'm the one who contacted you. The anonymous tip.
}

Maya Chen: I was hired as a content analyst. I thought we were doing marketing. Then I started seeing the target lists. The psychological profiles. The projected casualties.

Maya Chen: They're planning to kill people. On purpose. They call it "Operation Shatter."

+ [Tell me everything]
    ~ discussed_operation = true
    -> operation_details
+ [Who's behind it?]
    ~ warned_about_derek = true
    -> derek_intel

// ================================================
// OPERATION DETAILS
// ================================================

=== operation_details ===
{maya_away: -> not_here}
~ maya_settled = false
~ discussed_operation = true
#unlock_task:inform_safetynet_operation_shatter

// She has already heard how it ended (launch_news or stopped_news).
{maya_end_said:
    Maya Chen: You know more about it than I do now.
    -> hub
}
// After the device is used there is no countdown left to describe.
{ready_for_debrief:
    ~ maya_end_said = true
    ~ maya_derek_said = derek_confronted
    {player_launched_attack or launch_timed_out:
        Maya Chen: It went out, didn't it? Go. There's nothing left to stop here.
    - else:
        Maya Chen: It's over? Then go. I'll be all right.
    }
    -> hub
}
// Timed out, code not yet entered: the alerts are out, so no countdown either.
{launch_timed_out:
    ~ maya_end_said = true
    ~ maya_derek_said = derek_confronted
    Maya Chen: It's gone out, hasn't it? Then go and finish it.
    -> hub
}
{m01_derek_code_in:
    ~ maya_derek_said = derek_confronted
    Maya Chen: He's started it? Don't stand here. Go!
    -> hub
}

Maya Chen: From what I've gathered, Operation Shatter is a coordinated disinformation attack.

Maya Chen: They've profiled millions of people: who reacts fastest to an alert, who forwards without checking, who trusts which channels.

Maya Chen: The plan is to send fake emergency messages (hospital closures, bank failures, government alerts), tuned per segment where they think it'll spread fastest.

Maya Chen: The panic will swamp real emergency capacity and cause deaths: delayed response, overcrowding, accidents. They've calculated it: 42 to 85 people will die in the first 24 hours.

+ [And they're okay with that?]
    Maya Chen: Derek calls it "education."
    Maya Chen: Says the deaths will teach people not to trust digital communications. He's insane. But he believes every word.
    -> hub
+ [When does it launch?]
    ~ maya_launch_told = true
    Maya Chen: Sunday. 6 AM. That's when the messages go out.
    Maya Chen: You have three days to stop it.
    -> hub

// ================================================
// DEREK INTEL
// ================================================

=== derek_intel ===
{maya_away: -> not_here}
~ maya_settled = false
~ warned_about_derek = true

{derek_confronted:
    ~ maya_derek_said = true
    Maya Chen: Derek. He was never really marketing. He ran the whole thing.
    -> hub
}

Maya Chen: Derek. He's not really marketing.

Maya Chen: He's ENTROPY. Part of a cell called "Social Fabric."

Maya Chen: Derek's the operations lead. He built the target lists, wrote the fake messages, coordinated with their technical people.

+ (asked_evidence) [Where's the evidence?]
    ~ maya_evidence_asked = true
    Maya Chen: I've overheard and glimpsed so much, but haven't dared to gather physical evidence. But I'm sure it's there. Derek's sloppy. He thinks he's untouchable.
    Maya Chen: If you can get into his office, I'd start there. And the server room: that's where the real infrastructure lives.
    -> hub
+ [What about the others here?]
    Maya Chen: Kevin's innocent. He's suspicious of Derek but doesn't know the full picture.
    Maya Chen: Sarah just works reception. She doesn't know anything.
    -> hub

// ================================================
// CONVERSATION HUB
// ================================================

=== hub ===
~ maya_settled = true
{maya_away: -> not_here}
// Her reaction to what has happened. It sits here, not in start, because a chat closed with X reopens at the hub.
{revealed_informant and not maya_end_said and (player_launched_attack or launch_timed_out): -> launch_news}
{revealed_informant and not maya_end_said and ready_for_debrief: -> stopped_news}
{revealed_informant and not maya_end_said and not maya_derek_said and derek_confronted: -> derek_news}
// She heard how the launch ended while Derek was loose, and he has been dealt with since.
{revealed_informant and maya_end_said and not maya_derek_said and derek_confronted:
    ~ maya_derek_said = true
    {player_launched_attack or launch_timed_out:
        Maya Chen: So Derek's done. Too late to stop the alerts, but it's something. #delivery: strained
    - else:
        Maya Chen: So Derek's done. Thank you.
    }
}
+ {not discussed_operation} [Tell me about Operation Shatter]
    -> operation_details
// Once Derek is dealt with, the Derek questions are worded for after the fact (derek_intel and
// patricia_story answers already fit), and the goodbye no longer talks about investigating.
+ {not warned_about_derek} [{derek_confronted:Who was Derek, really?|What can you tell me about Derek?}]
    -> derek_intel
+ {not asked_about_patricia} [{derek_confronted:Did Derek hurt anyone else here?|Has anyone else here asked questions about Derek?}]
    -> patricia_story
+ {revealed_informant and not ready_for_debrief and not launch_timed_out and not derek_confronted and not m01_derek_code_in} [What should I do first?]
    -> tactical_advice
+ [{ready_for_debrief or launch_timed_out or derek_confronted:I have to go.|I need to keep investigating}]
    #exit_conversation
    {
    - not revealed_informant and derek_confronted:
        Maya Chen: Mind how you go.
    - maya_blames_player:
        Maya Chen: Just go. #delivery: cold
    - derek_confronted and ready_for_debrief:
        Maya Chen: Take care. I'll be all right.
    - derek_confronted:
        Maya Chen: Finish it. I'll be all right.
    - revealed_informant and ready_for_debrief and not player_launched_attack and not launch_timed_out:
        Maya Chen: Be careful. He'll know by now that someone stopped it.
    - ready_for_debrief:
        Maya Chen: Be careful out there.
    - else:
        Maya Chen: Be careful. Derek's paranoid. If he suspects you're onto him, he won't just walk away.
    }
    // Ends the story (not -> hub): -> hub ran on to the hub choices in the same step, so the reopen
    // showed this goodbye as its recap (same shape as Kevin's A31). A finished story restarts at start, which greets.
    -> DONE

// ================================================
// AFTERMATH: her reaction, once each. The flag is set in the choices, so a chat closed
// with X at them opens on the same line again.
// ================================================

=== derek_news ===
~ maya_settled = false
Maya Chen: So Derek's done. What about the launch?
+ [I still have to stop it.]
    ~ maya_derek_said = true
    Maya Chen: Then don't wait for me. Go.
    -> hub
+ [I'm on it. Are you all right?]
    ~ maya_derek_said = true
    Maya Chen: Ask me when it's stopped.
    -> hub

=== stopped_news ===
~ maya_settled = false
{maya_derek_said or not derek_confronted:
    Maya Chen: Well? Did you stop it?
- else:
    Maya Chen: So Derek's done. Did you stop the launch?
}
+ [Yes. Your tip is why we could.]
    ~ maya_end_said = true
    ~ maya_derek_said = derek_confronted
    Maya Chen: I nearly didn't send it. #delivery: quietly, letting out a breath
    -> hub
+ [Yes. Nothing went out.]
    ~ maya_end_said = true
    ~ maya_derek_said = derek_confronted
    Maya Chen: Then I might actually sleep tonight. Thank you. #delivery: relieved
    -> hub

// Pressed or timed out. Only a player who pressed launch can say so.
=== launch_news ===
~ maya_settled = false
{derek_confronted and not maya_derek_said:
    Maya Chen: So Derek's done. But one of his alerts just came through on my phone. It says my bank's collapsed. #delivery: shaken
- else:
    Maya Chen: One of Derek's alerts just came through on my phone. It says my bank's collapsed. #delivery: shaken
}
+ [I'm sorry. It went out.]
    ~ maya_end_said = true
    ~ maya_derek_said = derek_confronted
    Maya Chen: Then tell people it's fake, as fast as you can.
    -> hub
+ {launch_timed_out} [The clock ran out on us.]
    ~ maya_end_said = true
    ~ maya_derek_said = derek_confronted
    Maya Chen: All those weeks waiting for someone to come, and it still went out.
    -> hub
+ {not launch_timed_out} [It went out because I launched it.]
    ~ maya_end_said = true
    ~ maya_derek_said = derek_confronted
    ~ maya_blames_player = true
    Maya Chen: You? I sent that tip so somebody would stop it. #delivery: stunned
    -> hub

// ================================================
// PATRICIA STORY
// ================================================

=== patricia_story ===
{maya_away: -> not_here}
~ maya_settled = false
~ asked_about_patricia = true

Maya Chen: Patricia Wells, our old manager. Derek got her fired. I saw his emails to HR the week before she went.

// Her notes already taken: don't send the player to the briefcase.
{doc_patricia_notes: -> hub}

Maya Chen: If you want her side of it, try the briefcase in her office.

+ [What's in the briefcase?]
    Maya Chen: Her investigation notes, I think. A timeline of what she found.
    Maya Chen: I never got a good look. She kept everything locked up tight. Smart, given what happened to her.
    -> hub

// ================================================
// TACTICAL ADVICE
// ================================================

=== tactical_advice ===
{maya_away: -> not_here}
~ maya_settled = false
// R1-3: the rooms are named here only if "Where's the evidence?" did not already name them (P2-9).
{not maya_evidence_asked:
    Maya Chen: Derek's office first, then the server room.
}
Maya Chen: Derek notices who goes where, so don't hang around.

+ {not maya_launch_told and not launch_timed_out and not m01_derek_code_in} [How long have we got?]
    Maya Chen: Operation Shatter launches Sunday. We don't have much time.
    -> hub
+ [I'll get started]
    #exit_conversation
    Maya Chen: Good luck. And... thank you. For coming.
    Maya Chen: I was starting to think no one cared about stopping this.
    // Same goodbye shape as the hub close: -> DONE so a reopen greets. maya_settled is set here because
    // hub (which sets it) is skipped, and her conversation_closed routine needs it (R1-2).
    ~ maya_settled = true
    -> DONE
