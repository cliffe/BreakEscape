// ================================================
// Mission 1: First Contact - Kevin Park (IT Manager)
// Located in IT Room (PIN locked)
// Provides lockpicks, server keycard, and password hints
// ================================================

VAR influence = 0
VAR met_kevin = false
VAR discussed_audit = false
VAR asked_about_derek = false
VAR asked_about_passwords = false
VAR given_lockpick = false
VAR given_keycard = false
VAR given_password_hints = false
VAR kevin_gear_all = false      // synced scenario global: took the lockpicks and keycard together; echoed in the debrief
VAR warned_about_derek = false
VAR patricia_introduced = false   // ink-local: the first Patricia line says who she is, later ones just use the name

// Global variables synced from scenario
VAR framing_evidence_seen = false
VAR kevin_choice = ""
VAR kevin_advice = ""
VAR kevin_evidence_shown = false
VAR kevin_protected = false
VAR kevin_accused = false
VAR contingency_file_read = false
VAR derek_confronted = false
VAR m01_kevin_warned_after_derek = false   // warned once Derek was already dealt with
VAR m01_door_log_wiped = false
VAR doc_it_incident_log = false
VAR m01_kevin_wipe_said = false            // the wipe bark was shown
VAR m01_kevin_wipe_greeted = false         // Kevin has opened a chat on the wipe
VAR m01_kevin_chat_closed = false          // a first chat has ended: the quiz opens from the next
VAR player_launched_attack = false         // the launch went out: pressed, or the countdown ran out
VAR launch_timed_out = false
VAR ready_for_debrief = false              // synced global: the launch was aborted or went out
// Saved flags: he has reacted to Derek being dealt with, and to the fake alerts
VAR kevin_derek_said = false
VAR kevin_alerts_said = false
VAR kevin_stopped_told = false             // the player told him the alerts were stopped
// kevin_warned is tracked via kevin_choice == "warn"

// Security Audit Variables
VAR security_audit_given = false
VAR security_audit_completed = false   // synced global: the quiz was finished
VAR audit_questions_asked = 0
VAR audit_correct_answers = 0
VAR audit_wrong_answers = 0
VAR audit_doubts = 0
VAR audit_paused = false        // the quiz was put off; the hub offers to finish it
VAR m01_audit_offered = false     // synced global: the hub has offered the quiz; the debrief only remarks on a missed audit then

// ================================================
// START: FIRST MEETING
// ================================================

=== start ===
#set_variable:talked_to_kevin=true
#complete_task:meet_kevin
{not met_kevin:
    // Met only once Derek is dealt with, he already knows (first_meeting, security_situation), so derek_news must not repeat it.
    ~ kevin_derek_said = derek_confronted
    Kevin Park: Oh hey! You found the IT room. I'm Kevin. IT manager, sole IT department, and professional worrier.
    {derek_confronted:
        Kevin Park: You're the security auditor, right? I just heard about Derek. I've been worried about him for months.
    - else:
        Kevin Park: You're the security auditor, right? Thank god you're here.
        Kevin Park: I've been telling them we need a review for months.
    }
    -> first_meeting
}
{met_kevin:
    // Hub opens on the news or the wipe the first time; these are the chats after that.
    {
    - (derek_confronted and not kevin_derek_said) or ((player_launched_attack or launch_timed_out) and not kevin_alerts_said):
    - m01_door_log_wiped and not m01_kevin_wipe_greeted:
    - kevin_choice == "wrongly_accused":
        Kevin Park: What do you need now? #delivery: flat, tired
    - player_launched_attack or launch_timed_out:
        Kevin Park: I'm still getting the word round about those alerts. What do you need?
    - derek_confronted:
        Kevin Park: Hi again. What do you need?
    - else:
        Kevin Park: Hey, what's up? Found anything interesting yet?
    }
    -> hub
}

// ================================================
// FIRST MEETING
// ================================================

=== first_meeting ===
// Engine robustness audit (m01-m08): the met flag is set in each opening choice, not
// before the opening, so an Esc and a reload at these choices bring the opening back
// instead of skipping to the hub.
#complete_task:meet_kevin
+ [Happy to help. What's the security situation?]
    ~ met_kevin = true
    ~ influence += 2
    ~ discussed_audit = true
    # influence_increased
    -> security_situation
+ [I'll need access to secure areas for testing]
    ~ met_kevin = true
    ~ discussed_audit = true
    -> access_discussion
+ [You seem stressed]
    ~ met_kevin = true
    ~ influence += 1
    ~ discussed_audit = true
    # influence_increased
    -> kevin_stress

// ================================================
// SECURITY SITUATION
// ================================================

=== security_situation ===
{not derek_confronted: -> security_situation_open}

Kevin Park: Derek's login kept opening the server room at 2 AM. I flagged it to management three times. Nothing happened.

+ [You were right about him.]
    ~ warned_about_derek = true
    ~ influence += 1
    # influence_increased
    Kevin Park: I'd rather have been wrong.
    -> offer_tools
+ [I still need to check what he left behind.]
    Kevin Park: Then you'll want to get into the servers.
    -> offer_tools

=== security_situation_open ===
Kevin Park: Honestly? I'm worried.

Kevin Park: Someone's been accessing the server room without authorisation. Late at night. Multiple times.

Kevin Park: I flagged it to management three times. Nothing happened.

+ [Who do you think it is?]
    ~ warned_about_derek = true
    ~ influence += 1
    # influence_increased
    -> derek_suspicion
+ [That's what I'm here to investigate]
    Kevin Park: Good. Because I'm starting to feel like I'm the only one who cares about security around here.
    -> offer_tools

// ================================================
// DEREK SUSPICION
// ================================================

=== derek_suspicion ===
Kevin Park: I think it's Derek Lawson. Marketing, supposedly. #delivery: lowering his voice

Kevin Park: His credentials keep opening the server room at 2 AM. It's all in the log on my desk.

+ [I'll look into it]
    ~ influence += 2
    # influence_increased
    Kevin Park: Please do. But be careful. Derek has friends in high places.
    Kevin Park: Here, let me give you some tools that might help.
    -> offer_tools
+ [Could be someone spoofing his credentials]
    Kevin Park: Maybe. But I don't think so. I've seen him leaving the office at weird hours.
    -> offer_tools

// ================================================
// ACCESS DISCUSSION
// ================================================

=== access_discussion ===
Kevin Park: Right, you'll need access to secure areas.

Kevin Park: I've got a keycard for the server room. It's on the south side of the IT room.

Kevin Park: And for physical security testing, I've got something special.

-> offer_tools

// ================================================
// KEVIN STRESS
// ================================================

=== kevin_stress ===
Kevin Park: Yeah, it's been a rough few months.

Kevin Park: {patricia_introduced: Ever since Patricia got fired, things have felt... off.|Ever since they fired Patricia, our old manager, things have felt... off.}
~ patricia_introduced = true

Kevin Park: She'd been looking into Derek's projects. Told me to keep well out of it.

Kevin Park: Now she's gone and nobody will tell me why.

+ [What was she investigating?]
    ~ warned_about_derek = true
    Kevin Park: I don't know exactly. Something about Derek's "external partners."
    -> offer_tools
+ [Let's focus on the audit]
    Kevin Park: Right. Sorry. Let me get you set up.
    -> offer_tools

// ================================================
// OFFER TOOLS
// ================================================

=== offer_tools ===
Kevin Park: Okay, so for the audit I can give you a lockpick set. I bought it for when people lock themselves out, but it's useful for testing physical security.

Kevin Park: Also, here's my server room keycard. You'll need it to access the main servers.

Kevin Park: I've set up a Kali Linux workstation in there for you. Use it for the technical side of the audit.

+ [I'll take all of it]
    ~ kevin_gear_all = true
    ~ given_lockpick = true
    ~ given_keycard = true
    ~ given_password_hints = true
    #give_item:lockpick
    #give_item:keycard
    #give_item:notes
    #gesture:give
    Kevin Park: Here you go. The lockpicks work on most of the older locks around here.
    {not derek_confronted:
        Kevin Park: Just... be careful, okay? Something's not right here.
    }
    -> hub
+ [Just the keycard for now]
    ~ given_keycard = true
    #give_item:keycard
    #gesture:give
    Kevin Park: Sure. Let me know if you need anything else.
    -> hub

// ================================================
// CONVERSATION HUB
// ================================================

=== hub ===
// His reaction to Derek being dealt with, then to the alerts, once each. If both are new, alerts_news covers
// both, unless he was reported: that he raises himself.
{derek_confronted and not kevin_derek_said and (kevin_choice == "wrongly_accused" or kevin_alerts_said or not (player_launched_attack or launch_timed_out)): -> derek_news}
{(player_launched_attack or launch_timed_out) and not kevin_alerts_said: -> alerts_news}
// The first chat after the door-log wipe opens on it. It sits here, not in start, because a
// chat closed with X reopens at the hub.
{m01_door_log_wiped and not m01_kevin_wipe_greeted:
    ~ m01_kevin_wipe_greeted = true
    #set_variable:m01_kevin_wipe_greeted=true
    Kevin Park: Someone's wiped the server room door log. Months of it, gone. #delivery: shaken, angry
    {not m01_kevin_wipe_said and not doc_it_incident_log:
        Kevin Park: My paper log on the desk is the only copy left.
    }
}
// Same condition as the audit choice below.
{not (security_audit_given or security_audit_completed) and (given_lockpick or given_keycard) and m01_kevin_chat_closed:
    ~ m01_audit_offered = true
}
+ {framing_evidence_seen and kevin_choice == ""} [I have evidence that implicates you in the breach. Explain yourself.]
    -> evidence_confrontation
+ {contingency_file_read and kevin_choice == ""} [I need to tell you something about Derek]
    -> warn_kevin_direct
+ {ready_for_debrief and not player_launched_attack and not launch_timed_out and not kevin_stopped_told} [Fake emergency alerts were about to go out from here. They've been stopped.]
    ~ kevin_stopped_told = true
    {
    - kevin_choice == "wrongly_accused":
        Kevin Park: Then put that in your report. Derek did it. I didn't. #delivery: flat, tired
    - kevin_choice == "warn" or kevin_choice == "evidence":
        Kevin Park: And he'd have let me take the blame for that too. Thank you.
    - derek_confronted:
        Kevin Park: From here? My own family would have believed them. Thank you.
    - else:
        Kevin Park: From here? That has to be Derek. Please don't let him walk out.
    }
    -> hub
+ {not (security_audit_given or security_audit_completed) and (given_lockpick or given_keycard) and m01_kevin_chat_closed} [{audit_paused: Let's finish that audit update.|I'd like to give you a preliminary security audit update}]
    {audit_paused: -> audit_resume}
    -> security_audit_start
+ {not given_lockpick} [About those lockpicks...]
    -> get_lockpicks
+ {not given_keycard} [I need the server room keycard]
    -> get_keycard
+ {not asked_about_passwords and (influence >= 2 or security_audit_given or security_audit_completed)} [Tell me about password security here]
    -> ask_passwords
+ {not asked_about_derek and influence >= 3} [What else can you tell me about Derek?]
    -> ask_about_derek
+ [{derek_confronted:I have to go. Thanks for the help.|I'll keep investigating. Thanks for the help.}]
    #exit_conversation
    {
    - kevin_choice == "wrongly_accused":
        Kevin Park: Just tell them the truth about me. Please.
    - derek_confronted:
        Kevin Park: Any time. I mean it.
    - else:
        Kevin Park: No problem. And seriously, if you find anything, let me know. I need to know I'm not going crazy.
    }
    // Ends the story (not -> hub): -> hub ran on to the hub choices in the same step, so the reopen
    // showed this goodbye as its recap (R2 proof). A finished story restarts at start, which greets.
    -> DONE

// ================================================
// AFTERMATH: his reaction, once each. The flags are set in the choices, so a chat closed
// with X at them opens on the same line again. He never learns who sent the alerts.
// ================================================

=== derek_news ===
{
- kevin_choice == "wrongly_accused":
    Kevin Park: I heard about Derek. You reported the wrong man. #delivery: hurt, controlled
    + [I know. I'll tell them that.]
        ~ kevin_derek_said = true
        Kevin Park: Then do it soon. My name's on that report.
        -> hub
    + [That's for the investigators now.]
        ~ kevin_derek_said = true
        Kevin Park: Then I'd better find a solicitor.
        -> hub
- else:
    {kevin_advice == "calm" and not m01_kevin_warned_after_derek:
        Kevin Park: I heard about Derek. I acted normal, like you said.
    - else:
        Kevin Park: I heard about Derek. So I wasn't going crazy.
    }
    + [{kevin_advice == "calm" and not m01_kevin_warned_after_derek:You did well.|You weren't.} It was him in your server room.]
        ~ kevin_derek_said = true
        Kevin Park: Finally. Somebody actually looked.
        -> hub
    + [Keep it quiet for now.]
        ~ kevin_derek_said = true
        Kevin Park: Easy. Nobody asks IT anything.
        -> hub
}

=== alerts_news ===
{derek_confronted and not kevin_derek_said:
    Kevin Park: I heard about Derek, and now this.
}
Kevin Park: My phone won't stop. Emergency alerts, all saying the hospital's shut. The sender looks wrong to me. Are they fake?
+ [They're fake. Warn everyone you can.]
    ~ kevin_alerts_said = true
    ~ kevin_derek_said = derek_confronted
    Kevin Park: I'll ring home first, then message everyone on the staff list.
    -> hub
+ [I can't say much. Don't trust any of them.]
    ~ kevin_alerts_said = true
    ~ kevin_derek_said = derek_confronted
    Kevin Park: That's all I needed. I'll get the word round.
    -> hub

// ================================================
// GET LOCKPICKS
// ================================================

=== get_lockpicks ===
~ given_lockpick = true
#give_item:lockpick
#gesture:give

Kevin Park: Here's the lockpick set. It's professional grade.

#give_item:notes
Kevin Park: Most of the older locks in the building are vulnerable. Good for testing security.

-> hub

// ================================================
// GET KEYCARD
// ================================================

=== get_keycard ===
~ given_keycard = true
#give_item:keycard
#gesture:give

Kevin Park: Here's my server room keycard.

Kevin Park: The servers hold everything. If there's evidence of unauthorised activity, that's where you'll find it.

-> hub

// ================================================
// WARN KEVIN - Direct warning after finding CONTINGENCY file
// Triggered by contingency_file_read = true (global var from scenario)
// ================================================

=== warn_kevin_direct ===
Kevin Park: You found something. I can tell.

Kevin Park: Is it about the name-filing thing? Because I've been trying to figure out who's been submitting reports in my name and...

+ {not derek_confronted} [Kevin. Stop. Derek is planning to frame you for the entire breach.]
    -> warn_kevin_details
+ {derek_confronted} [Kevin. Stop. Derek set you up to take the blame for the entire breach.]
    -> warn_kevin_details
+ [Actually, it's nothing. Never mind.]
    Kevin Park: ...Okay. If you say so. I'll be here if you change your mind.
    -> hub

=== warn_kevin_details ===
Kevin Park: Say that again.

{
- derek_confronted:
    Player: I found it in his files. Fake logs, forged emails, all pointing to you.
    Player: He's been dealt with, but the logs are still there. Whoever opens those systems next will come for you.
- else:
    Player: I found a contingency plan in Derek's files. Fake logs, forged emails, all pointing to you.
    Player: If this investigation closes in on him, he activates it. You get arrested. He walks.
}

Kevin Park: {patricia_introduced: Patricia.|Patricia. Our old manager.} #delivery: quietly
~ patricia_introduced = true

{
- derek_confronted:
    Kevin Park: That's why she was fired. She got too close to Derek and he neutralised her. And I was next.
- else:
    Kevin Park: That's why she was fired. She got too close to Derek and he neutralised her. And now he's got a ready-made scapegoat if someone else gets too close.
}

Kevin Park: How do I... what do I do? I have two kids. I can't... #delivery: frightened, faltering

+ {derek_confronted} [Stay put. When they come, tell them what I've just told you.]
    #set_variable:kevin_choice=warn
    #set_variable:kevin_advice=calm
    #set_variable:kevin_protected=true
    #set_variable:m01_kevin_warned_after_derek=true
    Kevin Park: Okay. I can do that.
    Kevin Park: You're not just an auditor, are you.
    Kevin Park: Don't answer that. I think I'm better off not knowing.
    Kevin Park: Just... thank you. Genuinely.
    #exit_conversation
    -> hub
+ {not derek_confronted} [Act normal. We handle Derek. You won't be touched.]
    #set_variable:kevin_choice=warn
    #set_variable:kevin_advice=calm
    #set_variable:kevin_protected=true
    Kevin Park: Act normal. Okay. I can do that.
    Kevin Park: You're not just an auditor, are you.
    Kevin Park: Don't answer that. I think I'm better off not knowing.
    Kevin Park: Just... thank you. Genuinely.
    #exit_conversation
    -> hub
+ [Document everything you know about Derek. Timestamp it. Send it somewhere safe.]
    #set_variable:kevin_choice=warn
    #set_variable:kevin_advice=document
    #set_variable:kevin_protected=true
    {derek_confronted:
        #set_variable:m01_kevin_warned_after_derek=true
    }
    Kevin Park: Right. Yes. A paper trail they can't dismiss.
    Kevin Park: I'll send a copy to my personal email and a solicitor. If anything happens to me, there's a record.
    Kevin Park: I don't know who you are or why you're really here, but whatever you're doing, it's the right thing.
    #exit_conversation
    -> hub

// ================================================
// ASK ABOUT PASSWORDS
// ================================================

=== ask_passwords ===
~ asked_about_passwords = true
~ given_password_hints = true
~ influence += 1
# influence_increased

Kevin Park: Password security here is... not great.

Kevin Park: Company name plus numbers. Birthdays. Anniversary dates.

{derek_confronted:
    Kevin Park: Derek was one of the worst. His birthday or his anniversary, in everything.
- else:
    Kevin Park: Derek uses his birthday or anniversary in everything. Makes his passwords easy to guess.
}

-> hub

// ================================================
// ASK ABOUT DEREK
// ================================================

=== ask_about_derek ===
~ asked_about_derek = true

{derek_confronted: -> derek_looking_back}

Kevin Park: Derek's been here about 18 months. Senior Marketing Manager.

Kevin Park: At first he seemed normal. Then he started requesting "enhanced privacy" for his systems.

Kevin Park: Wanted separate network segments, encrypted communications, locked office at all times.

Kevin Park: Said it was for "client confidentiality" but... marketing doesn't need that level of security.

+ [What do you think he's really doing?]
    Kevin Park: I don't know. But whatever it is, it's not marketing.
    Kevin Park: He's been meeting with external people, calls them "partners."
    ~ influence += 2
    # influence_increased
    -> hub
+ [Maybe he's just paranoid]
    Kevin Park: {patricia_introduced: Maybe. But Patricia didn't think so. And now she's gone.|Maybe. But Patricia, our old manager, didn't think so. And now she's gone.}
    ~ patricia_introduced = true
    -> hub

=== derek_looking_back ===
Kevin Park: He asked for his own network segment and a locked office. Client confidentiality, he said. I set it all up for him.

+ [You couldn't have known.]
    ~ influence += 2
    # influence_increased
    Kevin Park: Maybe. I'm going through everything he ever asked me for, starting tonight.
    -> hub
+ [Who else was he working with?]
    Kevin Park: He met people from outside and called them "partners." I never got a name.
    -> hub

// ================================================
// SECURITY AUDIT - MCQ Assessment
// ================================================

=== security_audit_start ===
// The quiz counts once it is finished (audit_complete). Start the score clean.
~ audit_correct_answers = 0
~ audit_wrong_answers = 0
~ audit_questions_asked = 0
~ audit_doubts = 0

Kevin Park: Oh! Yeah, I'd love to hear what you've found so far.

Kevin Park: I mean, you're the professional. What's your assessment of our security posture?

Player: I've been observing and testing. Let me give you some preliminary findings.

{derek_confronted:
    Kevin Park: Please, go ahead. I need to know what else I've missed.
- else:
    Kevin Park: Please, go ahead. I need to know if I'm overreacting or if we really do have problems.
}

-> audit_question_1

// ================================================
// AUDIT QUESTION 1: Physical Security
// ================================================

=== audit_question_1 ===
~ audit_questions_asked += 1

Player: First, let's talk about physical security. What would you say is the most significant concern?

+ [The building's physical access controls are adequate for a company this size]
    ~ audit_wrong_answers += 1
    ~ influence -= 1
    # influence_decreased
    Kevin Park: Really? I was worried about those old door locks...
    Kevin Park: But I guess if you think they're adequate, maybe I'm being paranoid.
    -> audit_question_2
+ [The old mechanical locks and that PIN pad on the IT room are easily bypassed]
    ~ audit_correct_answers += 1
    ~ influence += 1
    # influence_increased
    Kevin Park: Yes! That's exactly what I've been saying!
    Kevin Park: I requested modern electronic locks six months ago. Budget was "under review."
    Kevin Park: Anyone with basic lockpicking skills could get into most rooms here.
    -> audit_question_2
+ [Physical security matters less than digital, and the locks can wait for next year's budget]
    ~ audit_wrong_answers += 1
    ~ influence -= 1
    # influence_decreased
    Kevin Park: Hmm. I thought physical access was important, but you're the expert.
    Kevin Park: I guess I should focus more on the digital side then.
    -> audit_question_2
+ [Can we finish this later?]
    -> audit_later

// ================================================
// AUDIT QUESTION 2: Access Control
// ================================================

=== audit_question_2 ===
~ audit_questions_asked += 1

Player: Second question: server room access. What would worry you most in the logs?

+ [Mostly normal office-hours access, and the odd late login is probably maintenance]
    ~ audit_wrong_answers += 1
    ~ influence -= 1
    # influence_decreased
    {derek_confronted:
        Kevin Park: Derek was logging in to the server room at 2 AM. That wasn't maintenance.
    - else:
        Kevin Park: But... what about those 2 AM logins to the server room?
        Kevin Park: Maybe I'm reading too much into it.
    }
    -> audit_question_3
+ [Derek's credentials being used for server room access at 2 AM is a red flag]
    ~ audit_correct_answers += 1
    ~ influence += 1
    # influence_increased
    Kevin Park: Thank you! I knew I wasn't crazy!
    {derek_confronted:
        Kevin Park: Management kept telling me he was just dedicated. I should have pushed harder.
    - else:
        Kevin Park: Management keeps telling me he's just "dedicated" and "works odd hours."
        Kevin Park: But we don't have anything in that server room that marketing should be accessing at all.
    }
    -> audit_question_3
+ [The access logs seem fine, but you should implement better monitoring]
    ~ audit_wrong_answers += 1
    ~ influence -= 1
    # influence_decreased
    Kevin Park: I thought the current logs were already showing problems...
    Kevin Park: But yeah, better monitoring couldn't hurt.
    -> audit_question_3
+ [Can we finish this later?]
    -> audit_later

// ================================================
// AUDIT QUESTION 3: Password Security
// ================================================

=== audit_question_3 ===
~ audit_questions_asked += 1
-> audit_doubt ->

Player: Third: password security. What's your assessment of the biggest vulnerability?

+ [Your complexity rules are sound; the weakness is that nobody rotates passwords often enough]
    ~ audit_wrong_answers += 1
    ~ influence -= 1
    # influence_decreased
    Kevin Park: I guess the requirements are technically there...
    Kevin Park: I just worry people are finding predictable ways around them.
    -> audit_question_4
+ [Staff are using predictable patterns: birthdays, company name plus numbers]
    ~ audit_correct_answers += 1
    ~ influence += 1
    # influence_increased
    Kevin Park: Exactly! I see it all the time in password reset requests.
    Kevin Park: "Viral2023" "Viral2024" - I've warned people but they keep doing it.
    Kevin Park: And Derek... well, you've probably figured out his pattern by now.
    -> audit_question_4
+ [Passwords aren't the real issue: focus on multi-factor authentication instead]
    ~ audit_wrong_answers += 1
    ~ influence -= 1
    # influence_decreased
    Kevin Park: We don't have MFA yet. Budget constraints.
    -> audit_question_4
+ [Can we finish this later?]
    -> audit_later

// ================================================
// AUDIT QUESTION 4: Personnel Security
// ================================================

=== audit_question_4 ===
~ audit_questions_asked += 1
-> audit_doubt ->

Player: Fourth: personnel security. What's the biggest red flag you see?

{not patricia_introduced:
    Kevin Park: You should know they fired our manager, Patricia, rather suddenly.
    ~ patricia_introduced = true
}

+ [Staff seem trustworthy, and the firing looks like an ordinary performance matter]
    ~ audit_wrong_answers += 1
    ~ influence -= 1
    # influence_decreased
    Kevin Park: I want to believe that, I really do.
    Kevin Park: {patricia_introduced: But Patricia's firing still bothers me.|But they fired Patricia, our old manager, and that still bothers me.}
    ~ patricia_introduced = true
    -> audit_question_5
+ [A manager investigating security concerns was suddenly fired: that's suspicious]
    ~ audit_correct_answers += 1
    ~ influence += 2
    # influence_increased
    Kevin Park: Right?! That's what worries me most!
    Kevin Park: {patricia_introduced: Patricia was asking the right questions. Then she was gone.|Patricia, our old manager, was asking the right questions. Then she was gone.}
    ~ patricia_introduced = true
    {derek_confronted:
        Kevin Park: And it worked. After that, nobody asked questions about Derek.
    - else:
        Kevin Park: It sends a message: don't ask questions about Derek.
    }
    -> audit_question_5
+ [You need better background checks and security clearances]
    ~ audit_wrong_answers += 1
    ~ influence -= 1
    # influence_decreased
    Kevin Park: I mean, we do background checks for sensitive positions...
    Kevin Park: But yeah, we could probably do better.
    -> audit_question_5
+ [Can we finish this later?]
    -> audit_later

// ================================================
// AUDIT QUESTION 5: Data Protection
// ================================================

=== audit_question_5 ===
~ audit_questions_asked += 1
-> audit_doubt ->

Player: Finally: data protection practices. What concerns you about how sensitive data is handled here?

+ [Data handling looks standard, and encryption on Derek's systems is just sensible practice]
    ~ audit_wrong_answers += 1
    ~ influence -= 1
    # influence_decreased
    Kevin Park: I suppose most people follow the basics...
    {derek_confronted:
        Kevin Park: But not Derek. He was using it to hide something.
    - else:
        Kevin Park: Though Derek's setup still seems excessive to me.
    }
    -> audit_complete
+ [Derek's encrypted comms and separate network segments lack business justification]
    ~ audit_correct_answers += 1
    ~ influence += 2
    # influence_increased

    Kevin Park: Yes! That's exactly it!
    Kevin Park: Marketing doesn't need that level of segmentation. We're not handling credit cards or medical records.
    {derek_confronted:
        Kevin Park: He told me it was for client confidentiality. I should have asked to see that in writing.
    - else:
        Kevin Park: He claims it's for "client confidentiality" but I've never seen documentation justifying the architecture.
        Kevin Park: It looks less like security and more like... hiding something.
    }
    -> audit_complete
+ [You need better encryption across the board]
    ~ audit_wrong_answers += 1
    ~ influence -= 1
    # influence_decreased
    Kevin Park: We have encryption where we need it...
    Kevin Park: Though I guess more couldn't hurt?
    -> audit_complete
+ [Can we finish this later?]
    -> audit_later

// ================================================
// AUDIT PAUSE AND RESUME
// ================================================

=== audit_later ===
// The question knot counts itself on entry: take it back, so resume returns to it.
~ audit_questions_asked -= 1
~ audit_paused = true
#exit_conversation
Kevin Park: Sure. Come and find me when you've got a minute.
// Ends the story, as the hub's goodbye does.
-> DONE

=== audit_resume ===
~ audit_paused = false
Kevin Park: Okay. Where were we?
{
- audit_questions_asked == 0:
    -> audit_question_1
- audit_questions_asked == 1:
    -> audit_question_2
- audit_questions_asked == 2:
    -> audit_question_3
- audit_questions_asked == 3:
    -> audit_question_4
- else:
    -> audit_question_5
}

// ================================================
// KEVIN LOSES PATIENCE - tunnel, reached from questions 3 to 5.
// Wrong answers cost trust: second wrong answer, then the fourth.
// ================================================

=== audit_doubt ===
{audit_wrong_answers >= 2 and audit_doubts == 0:
    ~ audit_doubts = 1
    Kevin Park: Hold on. That's twice you've told me not to worry, and I've got the logs open right here. #delivery: wary, a little stung
    ->->
}
{audit_wrong_answers >= 4 and audit_doubts == 1:
    ~ audit_doubts = 2
    Kevin Park: I'm starting to wonder if you've looked at anything in this building. #delivery: flat, disappointed
    ->->
}
->->

// ================================================
// AUDIT COMPLETE - Kevin's Response
// ================================================

=== audit_complete ===
~ security_audit_given = true

#set_variable:security_audit_completed=true
Kevin Park: Thank you. Seriously, thank you for taking the time to go through this with me.

{audit_correct_answers == 5:
    Kevin Park: You really understand what's happening here. Everything you've flagged matches my concerns exactly.
    Kevin Park: I've felt like I'm going crazy, or being paranoid. But you see it too.
    ~ influence += 3
    # influence_increased
}
{audit_correct_answers == 4:
    Kevin Park: Most of that matches what I've seen. There's one point I'd argue with, but you've got the shape of it.
    Kevin Park: It helps, hearing someone else say it out loud. I'll take that over being told I'm paranoid.
    ~ influence += 2
    # influence_increased
}
{audit_correct_answers == 3:
    Kevin Park: You've identified some key issues. A few things we see differently, but overall you're confirming my main worries.
    Kevin Park: At least I know I'm not completely off base with my concerns.
    ~ influence += 2
    # influence_increased
}
{audit_correct_answers == 2:
    Kevin Park: I appreciate the feedback, even if we see some things differently.
    {derek_confronted:
        Kevin Park: But I was right about Derek, so I'm keeping my own list.
    - else:
        Kevin Park: Maybe I am being too paranoid about some of this stuff.
        Kevin Park: But... I still can't shake the feeling something's wrong here.
    }
    ~ influence += 1
    # influence_increased
}
{audit_correct_answers <= 1:
    Kevin Park: I'll be straight with you. I expected more than that, and half of it is what I'd already ruled out myself.
    Kevin Park: I'll log it, but I'm checking it against my own notes before it goes anywhere near management. #delivery: polite but cooler
    ~ influence -= 1
    # influence_decreased
}

{audit_correct_answers >= 2:
    Kevin Park: I'm going to document your findings in my incident log.

    {derek_confronted:
        Kevin Park: Management didn't listen to me about Derek. They might listen to an auditor.
    - else:
        Kevin Park: If management won't listen to me, maybe they'll listen to the security auditor.
    }
}

{derek_confronted:
    Kevin Park: If you find anything else of Derek's, please tell me.
- else:
    Kevin Park: Keep investigating. And please, if you find anything concrete, tell me immediately.
}

-> hub

// ================================================
// EVIDENCE CONFRONTATION - Triggered by framing_evidence_seen = true
// Player has found planted evidence + contingency files, comes back to Kevin
// ================================================

=== evidence_confrontation ===
~ met_kevin = true
~ framing_evidence_seen = false
#set_variable:kevin_evidence_shown=true

Kevin Park: Implicates me? Show me. #delivery: alarmed

Kevin Park: That session's mine... no. Look at the timestamps. Someone used my credentials remotely. #delivery: reading fast, then certain

Kevin Park: {patricia_introduced: Patricia figured it out. That's why he had her fired. And if I'd kept pushing... that would have been me next.|Patricia, our old manager, figured it out. That's why he had her fired. And if I'd kept pushing... that would have been me next.} #delivery: his voice breaking slightly
~ patricia_introduced = true

{derek_confronted:
    Kevin Park: What happens now? Are they still going to think it was me?
- else:
    Kevin Park: What happens now? Am I... is Derek going to get away with it?
}

+ {contingency_file_read} [{derek_confronted:They won't|He's not}. We have his contingency files. He documented his own frame-up plan.]
    -> evidence_exonerated
+ {not contingency_file_read} [Something's not right. I'll keep investigating.]
    Kevin Park: Please, if you find anything that clears me, tell me immediately. I'm not the one who did this.
    #exit_conversation
    -> hub
+ [The evidence on file points to you, Kevin. I have to report what I found.]
    -> wrongly_accused_warning
+ [I'm not here to discuss it. This conversation is over.]
    Kevin Park: What? No, please. I can prove it. The header on that email, the simultaneous session flag...
    ~ framing_evidence_seen = false
    #exit_conversation
    -> hub
+ [You're working with Derek. Don't move.]
    #hostile:kevin_park
    Kevin Park: With Derek? Get away from me! #delivery: angry and frightened
    #exit_conversation
    -> hub

// ================================================
// EXONERATED - Player believes Kevin / reveals the truth
// ================================================

=== evidence_exonerated ===
Kevin Park: He documented it? He actually wrote down what he was planning to do to me?

Kevin Park: That's... that's both terrifying and the best news I've heard in months. #delivery: with a slow, shaky exhale of relief

Kevin Park: So what do I do? Do I just go back to my desk and pretend everything's normal?

+ {derek_confronted} [Stay put. When they come, tell them what I've just shown you.]
    #set_variable:kevin_choice=warn
    #set_variable:kevin_advice=calm
    #set_variable:kevin_protected=true
    #set_variable:m01_kevin_warned_after_derek=true
    Kevin Park: Okay. I can do that.
    Kevin Park: Can I ask: who are you, really? You're not just a security auditor, are you.
    Kevin Park: Actually, don't answer that. I think I'm better off not knowing.
    Kevin Park: Just... thank you. I thought I was going to be the next Patricia.
    #exit_conversation
    -> hub
+ {not derek_confronted} [Yes. Act normal. Let us handle Derek.]
    #set_variable:kevin_choice=warn
    #set_variable:kevin_advice=calm
    #set_variable:kevin_protected=true
    Kevin Park: Okay. Yeah. I can do that.
    Kevin Park: Can I ask: who are you, really? You're not just a security auditor, are you.
    Kevin Park: Actually, don't answer that. I think I'm better off not knowing.
    Kevin Park: Just... thank you. I thought I was going to be the next Patricia.
    #exit_conversation
    -> hub
+ [Leave the contingency files visible. Investigators will find the evidence themselves.]
    #set_variable:kevin_choice=evidence
    #set_variable:kevin_protected=true
    Kevin Park: So I'll be protected without even knowing how. I can work with that.
    Kevin Park: The forged email header alone should be enough for anyone paying attention.
    Kevin Park: Keep your cover. I'll keep mine. Good luck with whatever you're really doing here.
    #exit_conversation
    -> hub

// ================================================
// WRONGLY ACCUSED WARNING - Player chooses to report Kevin anyway
// Kevin makes a final plea; player can still back down or commit
// ================================================

=== wrongly_accused_warning ===
#set_variable:kevin_accused=true
Kevin Park: The report has a "HEADER MISMATCH DETECTED" flag. That's not me questioning it. That's the mail server's own forensic system flagging a forgery.

Kevin Park: And the anomaly report itself says my workstation was active at the same time the server room was being accessed.

Kevin Park: That means two sessions running simultaneously. That means someone else was using my credentials.

Kevin Park: You're a security professional. You know what those flags mean.

Kevin Park: Please. I have two kids. I've been trying to do the right thing here for months. #delivery: his voice breaking

+ {contingency_file_read} [The inconsistencies are there. I believe you. Tell me about Derek.]
    -> evidence_exonerated
+ {not contingency_file_read} [I believe you. I'll find proof.]
    Kevin Park: Please, if you find anything that clears me, tell me immediately. I'm not the one who did this.
    #exit_conversation
    -> hub
+ [The totality of evidence is too strong. I'm calling this in, Kevin.]
    #set_variable:kevin_choice=wrongly_accused
    Kevin Park: I understand you have a job to do. I just hope whoever reviews this actually reads the forensic notes.
    Kevin Park: For what it's worth, I hope you find whatever you're really looking for here.
    #exit_conversation
    -> hub
+ [You're working with Derek. Don't move.]
    #hostile:kevin_park
    Kevin Park: With Derek? Get away from me! #delivery: angry and frightened
    #exit_conversation
    -> hub
