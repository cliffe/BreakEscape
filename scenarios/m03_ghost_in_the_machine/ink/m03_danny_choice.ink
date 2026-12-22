EXTERNAL player_name()

// danny_fate is a scenario global; assigning it writes through to game state,
// where the credits and the debrief read it back. No unbound EXTERNAL getters.
VAR danny_fate = ""
VAR danny_scene_opened = false // Synced scenario global: set in each opening choice, so a reload mid-scene resumes at the_question instead of replaying the opener
VAR danny_evidence_seen = false // Synced scenario global: the player has seen Danny's hospital files; also set by the Infrastructure Assessment folder's onRead
// Story pass (flag 2): synced scenario globals. The FTP note says Zero Day rehearses
// St. Catherine's "before every healthcare job"; with it in hand the player can ask
// Danny which survey sites run the same build. danny_named_sites is read by the
// debrief (architect_investigation) and the credits.
VAR flag_ftp_submitted = false
VAR danny_named_sites = false // Synced scenario global
// Final round: a return visit gets its own line, skipped once after an exit.
VAR rest_quiet = false
VAR next_site_sold = false // Synced scenario global, read only
VAR danny_inbox_told = false // ink-local: the unanswered message has been mentioned once (opener or re-talk)

// Root divert. When a conversation has ended (-> DONE), the engine restores only
// its variables on the next talk and continues from the root (npc-conversation-
// state.js restoreNPCState). Without this line the root is empty and the player
// sees "(End of conversation)" instead of the start knot's re-entry routing.
-> start

=== start ===
#speaker:danny_foster
// Re-entry guard: the decision scene plays once. Talking again must not replay it
// and overwrite danny_fate.
{ danny_fate != "":
    -> after_choice
}
// Reload resume: the story position is not saved. The opening choices set this
// synced global, so a reload after them lands on the question, not the opener.
{ danny_scene_opened:
    -> the_question
}
Narrator: The nameplate on the door says Danny Foster.
Narrator: The office is small and lived-in. A framed photo faces the chair, and a box file sits on the desk. On the screen, a folder is still open: "St. Catherine's Regional -- Infrastructure Assessment".
{ next_site_sold:
    ~ danny_inbox_told = true
    Narrator: Over the folder, a new message from Sterling sits unanswered.
}
Narrator: A man is sitting in the dark with his coat on, as if he has been about to leave for hours and hasn't managed it. He doesn't startle.
Danny Foster: You're not one of ours. I'd know you.
// Pass 4 (fix 9): only assume the player has read his files if they have.
{ danny_evidence_seen:
    Danny Foster: You've seen it. The hospital files.
- else:
    Danny Foster: You're here about the hospital. Aren't you.
}
* [SAFETYNET. I'm investigating the St. Catherine's attack.]
    ~ danny_scene_opened = true
    -> reveal
* [St. Catherine's. Your reconnaissance. People died.]
    ~ danny_scene_opened = true
    -> guilt
* [She lied to you about the client, didn't she.]
    ~ danny_scene_opened = true
    -> sympathy
* {flag_ftp_submitted} [SAFETYNET. Zero Day rehearses St. Catherine's before every healthcare job. There's a next one.]
    ~ danny_scene_opened = true
    -> next_job

=== reveal ===
#speaker:danny_foster
Danny Foster: SAFETYNET.
Danny Foster: I didn't know. You have to believe that. She told me it was a security-awareness client. That's what the paperwork says because that's what she told me to write.
Danny Foster: And then I saw the news, and I knew what I'd handed her.
-> the_question

=== guilt ===
#speaker:danny_foster
Danny Foster: I know. I know what my map was for.
Danny Foster: I read every article. I could tell you which ward each box served. I mapped it. I keep thinking if I'd asked one more question --
Danny Foster: But I didn't. I did good, thorough work, and I gave it to her, and she sold it.
-> the_question

=== sympathy ===
#speaker:danny_foster
Danny Foster: Security-awareness training at a healthcare client. Her exact words. I even believed the invoice.
Danny Foster: I did the work. Careful work. And then the ransomware came in through the exact FTP box I'd flagged, and I understood what careful had bought.
-> the_question

=== the_question ===
#speaker:danny_foster
~ danny_evidence_seen = true
Danny Foster: Once I understood, I went to her. She told me I was paranoid. Then she gave me a raise and called me essential.
Danny Foster: She was buying my silence and I was letting her. Look what it bought.
Danny Foster: Now there's a stranger in my office at night, and I'm trying to explain the map.
Danny Foster: So. What happens now?
+ [Come in and testify. You were deceived. I'll put that in the report myself.]
    -> protect
+ [You drew the map, took the money, stayed quiet. You'll answer for it.]
    -> expose
+ [This isn't my call. You know what you did. Decide it yourself.]
    -> leave

// Pass 2 blind fixes 2 (A3 #6): each follow-up used to be a single button. Now the
// player commits or reconsiders after seeing how he takes it; either way the fate
// is set once, in the *_done knots, so the re-entry guard still holds.
=== protect ===
#speaker:danny_foster
Danny Foster: You'd do that. For me.
+ [Sterling goes down for her part. You don't have to. But you tell them everything.]
    // A4 fix pass: quieter, after the quiet scene before it.
    Danny Foster: Everything. I've carried it round for months. I'd like to put it down.
    -> protect_done
+ [Don't thank me yet. Thinking about it, the map's yours. You'll answer for it.]
    Danny Foster: ...Right. For a second there I thought I'd got away with it.
    -> expose_done

=== expose ===
#speaker:danny_foster
Danny Foster: You're not wrong. That's the worst of it. You're not wrong. #delivery: quietly
+ [I'm logging it all -- recon, emails, the raise. Cooperating helps you. Nothing erases it.]
    Danny Foster: Then I'll cooperate. For what it's worth. Just... in whatever you write, say I didn't know at the start. Please.
    -> expose_done
+ [You went to her when you worked it out. That counts. Come in and testify.]
    Danny Foster: You mean that? ...Then yes. Whatever they need.
    -> protect_done

=== leave ===
#speaker:danny_foster
Danny Foster: That's almost worse. At least a decision made for me isn't mine.
+ [Yours is the only one that'll hold. Make it.]
    -> left_done
+ [Fine. Then here's mine: come in, tell them everything, and I'll vouch for you.]
    Danny Foster: Thank you. I don't think I could have done it on my own.
    -> protect_done

// Story pass (flag 2): from the opening, or from a return visit once his fate is set.
=== next_job ===
#speaker:danny_foster
Danny Foster: Every healthcare job.
// "Of course there's a next one" means the job after this one, not a further sale of this site.
Danny Foster: Of course there's a next one. Nobody pays for two hundred and fourteen hospitals to use one.
Danny Foster: That FTP build wasn't only at St. Catherine's. I flagged it at nine more sites. Newer boxes, same build.
Narrator: He turns the screen towards you and opens a list he clearly knows by heart.
~ danny_named_sites = true
#set_global:danny_named_sites:true
{ next_site_sold:
    Danny Foster: Take them. And get them patched.
- else:
    Danny Foster: Take them. Get them patched before she sells the next one.
}
{ danny_fate != "":
    ~ rest_quiet = true
    -> after_choice
}
-> the_question

=== protect_done ===
#speaker:danny_foster
Narrator: He reaches for his phone with a hand that isn't quite steady, and for the first time he looks like he might sleep.
Narrator: He picks up a box file and the photo from the desk, and leaves.
~ danny_fate = "protected"
#set_global:danny_fate:protected
#complete_task:danny_choice_made
~ rest_quiet = true
#exit_conversation
-> after_choice

=== expose_done ===
#speaker:danny_foster
Narrator: He doesn't argue.
~ danny_fate = "exposed"
#set_global:danny_fate:exposed
#complete_task:danny_choice_made
~ rest_quiet = true
#exit_conversation
-> after_choice

=== left_done ===
#speaker:danny_foster
Narrator: You say nothing more. He looks at the photo, the folder, the phone.
Narrator: After a moment he stands and leaves.
~ danny_fate = "left"
#set_global:danny_fate:left
#complete_task:danny_choice_made
~ rest_quiet = true
#exit_conversation
-> after_choice

=== after_choice ===
// Resting point (m02 pattern): choices first, never DONE, so a re-talk in the
// same session lands here instead of "(End of conversation)".
#speaker:danny_foster
{ rest_quiet:
    ~ rest_quiet = false
- else:
    { danny_fate == "protected":
        Danny Foster: I've made the call.
    }
    { danny_fate == "exposed":
        { next_site_sold and not danny_named_sites and not danny_inbox_told:
            ~ danny_inbox_told = true
            Danny Foster: Sterling's messaged me. I haven't answered.
        - else:
            Danny Foster: Still here. Was there something else?
        }
    }
    { danny_fate == "left":
        Narrator: The office is empty. His coat is gone.
    }
    { danny_fate == "" or danny_fate == "ko":
        Narrator: He hasn't moved.
    }
}
+ {flag_ftp_submitted and not danny_named_sites and danny_fate != "ko"} [Zero Day rehearses St. Catherine's before every healthcare job. Which of your sites run that build?]
    -> next_job
+ {danny_fate == "protected"} [Danny's waiting for SAFETYNET's car. Leave him to it.]
    Danny Foster: They're sending someone for me. Thank you. I mean it.
    ~ rest_quiet = true
    #exit_conversation
    -> after_choice
+ {danny_fate == "exposed"} [Danny's sitting very still. Leave him.]
    Danny Foster: I'm not going anywhere. You know where to find me.
    ~ rest_quiet = true
    #exit_conversation
    -> after_choice
+ {danny_fate == "left"} [Leave]
    Narrator: The chair is empty.
    ~ rest_quiet = true
    #exit_conversation
    -> after_choice
+ {danny_fate == "" or danny_fate == "ko"} [Leave]
    ~ rest_quiet = true
    #exit_conversation
    -> after_choice
