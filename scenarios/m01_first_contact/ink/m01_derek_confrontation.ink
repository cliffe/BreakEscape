// ================================================
// Mission 1: First Contact - Derek Confrontation
// Act 3: Major Moral Choice
// UPDATED: Evil monologue, clear villain, no sympathy
// Player confronts Derek with Operation Shatter evidence
// ================================================

VAR confrontation_approach = ""    // diplomatic, aggressive, evidence_based
VAR derek_knows_safetynet = false
VAR derek_showed_remorse = false   // Spoiler: he won't
VAR heard_reasoning = false        // true once Derek has given his reasoning (the monologue); gates "You've heard my reasoning"
VAR final_choice = ""              // arrest, recruit, expose
VAR derek_confronted = false // Synced scenario global: the confrontation with Derek is over; also set by his globalVarOnKO
VAR derek_fight_triggered = false // Synced scenario global: the fight choice was made (a KO Respawn reloads the chat from start, so this brings it back to the decision)
VAR derek_choice_reached = false // Saved flag: the decision menu has been shown at least once (VARs survive a reload, the story position does not)

// External variables
VAR player_name = "Agent 0x00"
VAR evidence_collected = false
VAR found_casualty_projections = false
VAR architect_letter_taken = false // Synced scenario global (A8): true once the player takes The Architect's Letter from Derek's safe

// Entropy archive access — true once player reads ENTROPY Network Architecture
VAR entropy_reveal_read = false
VAR m01_derek_walk_heard = false // Synced scenario global: Derek's walk-on twin arrived and said his line in the IT room

VAR m01_derek_summoned = false // Synced scenario global: Derek has texted the player to come to the break room
VAR m01_derek_sending = false // Synced scenario global: Derek has started typing in the launch code
VAR m01_derek_code_in = false // Synced scenario global: the code is in and the countdown has started
VAR launch_timed_out = false // Synced scenario global: the countdown reached zero
VAR m01_door_log_wiped = false // Synced scenario global: Derek's walk-on twin wiped the IT station's door log
VAR doc_it_incident_log = false // Synced scenario global: the player has Kevin's paper IT Incident Log

// VM flags — still tracked for debrief scoring, not used as confrontation gate
VAR ssh_flag_submitted = false
VAR linux_flag_submitted = false
VAR sudo_flag_submitted = false

// ================================================
// START: DEREK APPEARS
// ================================================

=== start ===
// One-shot: once the confrontation is over, re-talk ends at once ("End of conversation").
// A reload or Respawn restores the saved story position, or restarts here when there is none,
// so the synced global guards the replay.
{derek_confronted:
    -> END
}
{m01_derek_sending and not m01_derek_code_in: -> still_sending}
{launch_timed_out:
    It's gone out. You were too slow. What's it to be? #delivery: cold, clipped
    -> confrontation_choice.menu
}
{m01_derek_code_in:
    It's sent. The clock's running. So, what's it to be? #delivery: cold, quick
    -> confrontation_choice.menu
}
// R5: the decision was reached and the fight (a KO Respawn) or a reload sent the player back here. Resume at
// the menu with one line, not the four menus again. "Back on your feet" is only true after a KO.
{derek_choice_reached or derek_fight_triggered:
    {derek_fight_triggered:
        Back on your feet. Then let's finish this. #delivery: calm, almost amused
    - else:
        You came back. So, what's it to be? #delivery: flat, unimpressed
    }
    -> confrontation_choice.menu
}
// Check if player has accessed the ENTROPY encrypted archive (has the full picture)
{not entropy_reveal_read:
    -> insufficient_evidence
}
// Player has the ENTROPY intelligence — proceed with confrontation.
// confront_derek is NOT completed here: opening the confrontation is not the confrontation.
// Each outcome sets derek_confronted, and the scenario's mapping on that global completes the task.

#set_global:m01_derek_talk_started:true
{m01_derek_summoned: You came. Good. | {m01_derek_walk_heard: I said I'd want to know why you were in my server room. | Still auditing? You've been busy.}}

{not m01_derek_summoned: I've been watching you, you know. The lockpicking. The server access. The files you've been copying.}

You're not an IT contractor. And you've found Operation Shatter.

- (openers)
+ [I know what you're planning, Derek.]
    ~ confrontation_approach = "aggressive"
    ~ derek_knows_safetynet = true
    -> derek_response_direct
+ {found_casualty_projections} [I've seen the casualty projections.]
    ~ confrontation_approach = "evidence_based"
    ~ derek_knows_safetynet = true
    -> derek_response_evidence
+ [SAFETYNET knows everything.]
    ~ confrontation_approach = "aggressive"
    ~ derek_knows_safetynet = true
    -> derek_response_safetynet
+ {found_casualty_projections && architect_letter_taken} [I have everything, the Architect's letter too. It's over, Derek.]
    ~ confrontation_approach = "evidence_based"
    ~ derek_knows_safetynet = true
    -> confrontation_choice
+ {found_casualty_projections && not architect_letter_taken} [I have the archive and network map. It's over, Derek.]
    ~ confrontation_approach = "evidence_based"
    ~ derek_knows_safetynet = true
    -> confrontation_choice
+ {m01_door_log_wiped && doc_it_incident_log} [You wiped the server room door log. Kevin kept a paper copy.]
    ~ confrontation_approach = "evidence_based"
    ~ derek_knows_safetynet = true
    Kevin. Of course he kept paper.
    -> confrontation_choice
// Once per conversation: the bluff fails, and the player must open with something else. A page reload offers it again, harmlessly.
* {m01_door_log_wiped && not doc_it_incident_log} [You wiped the server room door log.]
    Did I? Then there's nothing to say I was ever in there.
    -> openers

// A KO Respawn while the send bar is still filling. The position is restored afterwards, so end
// on -> start (not END): the next talk re-reads the globals. Tags stay on the line, or they slip.
=== still_sending ===
We're past talking. #delivery: hard, impatient #hostile #exit_conversation
-> start

// ================================================
// INSUFFICIENT EVIDENCE - PLAYER NEEDS VM FLAGS
// ================================================

=== insufficient_evidence ===
// Engine robustness audit (m01-m08): a reopen resumes here, not at start, so recheck.
// If the archive was read while this chat was closed, start opens the confrontation.
{entropy_reveal_read:
    -> start
}
{m01_derek_walk_heard: You again. Found anything in my server room, or just wandering? | Oh, you must be the IT contractor. Security audit, right?}
// The engine reads ahead past an #exit_conversation tag and saves the story here, after this
// line and before the next, so a reopen resumes at this point. Recheck the archive flag
// here too, or a reopen after the archive was read shows this stale hub (m01 deploy-gate finding).
{entropy_reveal_read:
    -> start
}
I'm kind of busy. Maybe check back later?

+ [I need to look at your systems]
    Feel free to look around the office. But I don't have time for an interview right now.
    Come back when you've actually found something worth discussing.
    #exit_conversation
    -> start
+ [We should talk about some irregularities I've found]
    Irregularities? Like what exactly?
    If you don't have specifics, I've got work to do. Come back when you have real evidence, not speculation.
    #exit_conversation
    -> start
+ [I'll come back later]
    Good idea. I'm sure the server room has plenty to keep you busy.
    #exit_conversation
    -> start

// ================================================
// DEREK RESPONDS - DIRECT APPROACH
// ================================================

=== derek_response_direct ===
"Planning." Such a neutral word for what we're doing.

We're not planning an attack. We're planning an education.

+ [You're planning to kill people.]
    Yes.
    -> derek_admits_casualties
+ [You're insane.]
    -> derek_calm_response

=== derek_calm_response ===
Insane? I'm the sanest person in this building.

Everyone else pretends the systems work. Pretends their data is secure. Pretends that trust is deserved.

I know the truth. And after Sunday, so will everyone else.

-> derek_admits_casualties

// ================================================
// DEREK RESPONDS - EVIDENCE APPROACH
// ================================================

=== derek_response_evidence ===
Ah. The casualty projections.

I was wondering if you'd find those. They're the most honest part of the whole operation.

+ [You calculated how many people would die.]
    Yes.
    -> derek_admits_casualties
+ [You wrote those numbers yourself.]
    Yes.
    -> derek_admits_casualties

// ================================================
// DEREK RESPONDS - SAFETYNET
// ================================================

=== derek_response_safetynet ===
SAFETYNET. The organisation that thinks surveillance protects people.

You found the files. The targeting lists. The message templates.

Good. Then you understand what's coming.

-> derek_admits_casualties

// ================================================
// DEREK ADMITS TO CASUALTIES - THE EVIL MONOLOGUE
// ================================================

=== derek_admits_casualties ===
Between 42 and 85 people will die in the first 24 hours.

We've segmented the population: demographic cohorts where tailored lies land hardest, multiplied by everyone else caught when the system buckles.

Hospitals overwhelmed by false closure alerts. Emergency lines jammed with spoofed calls: people who can't reach real help in time. Crowd crush and secondary crashes as everyone reacts at once. Heart attacks from sheer panic. It compounds.

I calculated every one of them.

+ [How can you be so calm about murdering people?]
    -> evil_monologue_part1
+ [You're a monster.]
    -> evil_monologue_part1
+ [Why?]
    -> evil_monologue_part1
+ [I don't need to hear this. You're done.]
    -> confrontation_choice
+ [Save it for your trial.]
    -> confrontation_choice

// ================================================
// EVIL MONOLOGUE - PART 1
// ================================================

=== evil_monologue_part1 ===
~ heard_reasoning = true
Murder? No. Think of it as... forced education.

Every security professional in the world says "humans are the weakest link." They write papers about it. Give talks at conferences. Collect consulting fees.

But no one actually DEMONSTRATES it. No one shows what happens when you target human psychology at scale.

We're going to prove, conclusively, undeniably, that digital trust is a lie. That every message you receive could be fake. That nothing is secure.

+ [Forty-two to eighty-five dead. You call that education?]
    -> evil_monologue_part3
+ [You're just terrorists with a philosophy degree.]
    -> derek_final_philosophy
+ [Stop talking. This is over.]
    -> confrontation_choice
+ [I'm not here to debate philosophy with you.]
    -> confrontation_choice

// ================================================
// EVIL MONOLOGUE - PART 3 (The Coldest Part)
// ================================================

=== evil_monologue_part3 ===
Call it sixty. #delivery: cold, quiet and controlled, low and slow, no shouting, quietly menacing

Do you know how many people die every year because they trusted the wrong email? Clicked the wrong link? Gave credentials to the wrong person? #delivery: cold, quiet and controlled, low and slow, no shouting, quietly menacing

Thousands. Tens of thousands. Deaths from delayed emergency response. Medical errors from compromised records. Violence incited by disinformation. #delivery: cold, quiet and controlled, low and slow, no shouting, quietly menacing

We're going to end that. One bad weekend, and then NO ONE will ever trust a digital message again without verification. #delivery: cold, quiet and controlled, low and slow, no shouting, quietly menacing

Sixty deaths to save tens of thousands per year. That's not murder. That's optimisation. #delivery: very low, slow and deliberate, the darkest line, a small pause before That's optimisation, chilling and quiet, no shouting

+ [You're calculating human lives like statistics.]
    -> derek_final_philosophy
+ [The Architect taught you this, didn't they?]
    -> architect_reference
+ [This ends now.]
    -> confrontation_choice

=== architect_reference ===
The Architect opened my eyes. But I chose this path myself.

Entropy is inevitable. Trust is a lie. Security through obscurity fails.

We just accelerate the lesson. Make it unavoidable. Make it hurt enough that people remember.

-> derek_final_philosophy

// ================================================
// DEREK'S FINAL PHILOSOPHY
// ================================================

=== derek_final_philosophy ===
You look at me like I'm a monster.

In ten years, when no one falls for phishing because Operation Shatter taught them to verify everything, you'll understand.

+ [You're delusional.]
    -> confrontation_choice
+ [You're going to prison for the rest of your life.]
    -> confrontation_choice
+ [I almost feel sorry for you. Almost.]
    -> confrontation_choice

// ================================================
// CONFRONTATION CHOICE (Major Decision)
// ================================================

=== confrontation_choice ===
// Closing the chat at the menu and talking again re-enters this knot from the top. The speech below is
// for the first time only; start has the line that fits now (countdown running, launched, or just back).
{derek_choice_reached or m01_derek_sending:
    -> start
}
~ derek_choice_reached = true
So. Here we are. What happens now is up to you.

This is the launch device. It fires on schedule unless someone stops it. #delivery: calm, almost amused

But know this. Even if you stop Operation Shatter here, the idea doesn't die. There are other cells. Other believers. Other architects of the inevitable.

- (menu)
+ [I'm taking you down. Now.] #color:red
    ~ final_choice = "fight"
    -> choice_fight
+ [I'm calling in SAFETYNET. You're under arrest.]
    ~ final_choice = "arrest"
    -> choice_arrest
+ [Work with us. Help us stop the other cells.]
    ~ final_choice = "recruit"
    -> choice_recruit
+ [I'm exposing everything publicly. Let the world see what you are.]
    ~ final_choice = "expose"
    -> choice_expose
+ [You know it's over. Drop the device. Surrender.]
    ~ final_choice = "surrender"
    -> choice_surrender

// ================================================
// CHOICE: FIGHT (Hostile Engagement)
// ================================================

=== choice_fight ===
Player: No lawyers. No trials. No platform for your twisted philosophy.

Derek Lawson: You're making a mistake. #delivery: wary, giving ground

Player: The only mistake was thinking you'd get to walk out of here.

Violence? How disappointing. I expected better from SAFETYNET.

Player: You calculated deaths like statistics. You don't get to lecture me about violence.

#hostile
#speaker:derek
#influence:-100

If you want a fight, you'll get one. But you won't stop ENTROPY. You'll just prove we're right about the system.

{not m01_derek_sending:
    Then I'm sending it now. I only need a minute. #delivery: cold and quick, a hand on the device
}

Come on then! #set_global:derek_fight_triggered:true

-> fight_close

// person-chat closes on a follow-on step tagged #exit_conversation without showing its text, so the
// tag can't go on "Come on then!". This line is never shown (same words and note: no new clip).
// -> start, as in still_sending, so a Respawn's next talk doesn't find the chat spent.
=== fight_close ===
We're past talking. #delivery: hard, impatient #exit_conversation
-> start

=== fight_outcome ===
#event:hostile_npc_defeated:derek

#speaker:derek
Derek Lawson: You think... you think this changes anything? #delivery: coughing, winded

I'm a martyr now. ENTROPY will remember this. The Architect will remember.

#speaker:narrator
Narrator: SAFETYNET backup arrives and restrains Derek Lawson. The launch device lies on the floor where he fell.

~ derek_confronted = true
#remove_npc
#exit_conversation

-> END

// ================================================
// CHOICE: ARREST (Surgical Strike)
// ================================================

=== choice_arrest ===
{launch_timed_out:
    Player: It went out. And you're going to spend the rest of your life in prison for it.
- else:
    Player: Operation Shatter dies today. And you're going to spend the rest of your life in prison.
}

Prison. How quaint.

You think concrete walls stop ideas? I'll become a martyr. People will study my philosophy. Question why I was silenced.

Player: You'll be a case study in how not to become a terrorist.

Terrorist. That's what they call educators who make people uncomfortable.

Narrator: You call in SAFETYNET backup. Derek doesn't resist. He's too confident that he's already won something.

-> arrest_outcome

=== arrest_outcome ===
// R3: the narrator line comes before the tags, so it shows before the close
// He leaves with them, so he is gone when the chat closes (#remove_npc, as in expose_outcome).
Narrator: Backup is at the door within minutes. They take Derek out in cuffs.
#set_global:derek_confronted:true
#give_item:launch-device
#remove_npc
#exit_conversation
-> END

// ================================================
// CHOICE: RECRUIT (Double Agent)
// ================================================

=== choice_recruit ===
Player: Turn informant. Give us ENTROPY from the inside.

So I'm a double agent now? Turn on The Architect?

Derek Lawson: You think I'd sell out the only people who understand the truth? For what? Reduced sentence? #delivery: with a scornful laugh

No. I'm not like you, willing to compromise principles for convenience.

Arrest me. Expose me. I don't care. But I will never betray ENTROPY.

Player: Then you leave me no choice.

Narrator: You call in SAFETYNET backup. Derek waits for them with his arms folded.

-> recruit_outcome

=== recruit_outcome ===
// R3: the narrator line comes before the tags, so it shows before the close
Narrator: Backup is on its way.
#set_global:derek_confronted:true
#give_item:launch-device
#exit_conversation
-> END

// ================================================
// CHOICE: EXPOSE (Public Disclosure)
// ================================================

=== choice_expose ===
Player: I'm taking everything. The casualty projections. The demographic segmentation. The targeting lists. The forged alerts you wrote to weaponise blind trust.

Player: I'm giving it all to the press. Let the world see what ENTROPY really is.

You think that hurts me? I WANT people to see this.

{launch_timed_out:
    Public disclosure means the philosophy spreads. People will read those projections, then look at what the alerts really did.
- else:
    Public disclosure means the philosophy spreads. People will read those casualty projections and think: what if it happened? What if next time we're not stopped?
}

Fear is the first step to wisdom. You're doing my work for me.

+ [Then the world will also see you in handcuffs.]
    Good. Martyrs need photographs.
    -> expose_execute
+ [At least they'll know to watch for people like you.]
    They'll watch. They still won't see us coming.
    -> expose_execute

=== expose_execute ===
{launch_timed_out: -> expose_too_late}
Player: They'll also see that SAFETYNET stopped you. That we found you before you killed anyone.

Player: And every time someone reads about Operation Shatter, they'll remember that we caught you. That your "inevitable entropy" wasn't so inevitable after all.

A temporary setback. Entropy always wins eventually.

Player: Not today.

-> expose_upload

// The countdown ran out: nobody can say Derek was stopped in time.
=== expose_too_late ===
Player: They'll also see your name on every one of those alerts, and that we caught you.

You caught me. You didn't stop it. #delivery: cold, satisfied

-> expose_upload

=== expose_upload ===
Narrator: You begin compiling the evidence for public release while calling in backup.

-> expose_outcome

=== expose_outcome ===
// R3: the narrator line comes before the tags, so it shows before the close (B2: a line after #exit_conversation never displayed)
Narrator: The evidence upload completes. SAFETYNET backup arrives. Derek Lawson is in custody.
#set_global:derek_confronted:true
#give_item:launch-device
#set_global:maya_identity_protected:false
#remove_npc
#exit_conversation
-> END

// ================================================
// CHOICE: SURRENDER (Derek stands down)
// ================================================

=== choice_surrender ===
Player: You know what I've got.
{found_casualty_projections:
    Player: Your casualty projections.
}
{architect_letter_taken:
    Player: The Architect's letter, from your own safe.
}
{found_casualty_projections && architect_letter_taken:
    Derek Lawson: ...You really do have everything. #delivery: after a pause, quietly, the fight going out of him
- else:
    Derek Lawson: ...That's enough. #delivery: after a pause, quietly, the fight going out of him
}

Derek Lawson: Shatter only teaches anything if the alerts look like the system failing on its own. #delivery: flat, thinking it through

Derek Lawson: With that in your hands, every alert gets traced back to me. It stops being a lesson. It's just a crime.

Narrator: Derek sets down the launch device.

{launch_timed_out:
    Derek Lawson: Take it. It's already gone out. I won't resist.
- else:
    Derek Lawson: Take it. Stop the launch. I won't resist.
}

But hear me: ENTROPY doesn't end with me. The Architect planned for this.

-> surrender_outcome

=== surrender_outcome ===
// R3: the narrator line comes before the tags, so it shows before the close (B2: a line after #exit_conversation never displayed)
Narrator: Derek's hands are empty. The launch device is yours. Backup reaches the front door, and you send him out to them.
#set_global:derek_confronted:true
#set_global:derek_surrendered:true
#give_item:launch-device
#exit_conversation
-> END
