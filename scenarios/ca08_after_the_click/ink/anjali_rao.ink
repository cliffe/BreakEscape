// ================================================
// Awareness E8, full episode: Anjali Rao (person, Training Room)
// Quayholt's information security analyst, 30s, Indian, moved from Bengaluru.
// She receives the reports, which is why she hosts the after-the-click episode.
// She frames the episode, then takes a short rehearsal after the first-hour scene
// (the kiosk's world beat opens the `rehearsal` knot): the player rings her as Hana.
// Her record carries the mappings that complete watch_first_hour (on the response
// global), say_it_to_anjali (on kit_ca08_reported) and sort_the_signs (on the defend
// set's done global). The ink reads the response and reported globals for the rehearsal.
// Resting point is the hub (m03 hub_quiet pattern): the goodbye parks there
// quietly, and a re-talk re-enters it and says the line that fits the moment.
// Placeholder sprite (female_scientist) until the PixelLab reset.
// ================================================

VAR kit_ca08_response = ""
VAR kit_ca08_reported = false
VAR kit_ca08_said = false
VAR episode_e8_after_the_click_defend_complete = false
VAR kit_defend_done = false
VAR kit_caught = false
VAR kit_key_caught = false
VAR kit_ca08_host_said = false
VAR hub_quiet = false

=== start ===
-> hub

=== hub ===
{ hub_quiet:
    ~ hub_quiet = false
- else:
    { kit_defend_done && not kit_ca08_host_said:
        { kit_key_caught:
            { kit_caught:
                Anjali Rao: You reported it while it was still just a bad feeling, and that is exactly the call that keeps a quiet morning quiet.
            - else:
                Anjali Rao: The faster someone says this looks wrong, the less there is for anyone to clean up, and you did say it.
            }
            Anjali Rao: To whoever was inside that account, every unreported minute is another message colleagues trust and another password reset, and you took those minutes away.
        - else:
            Anjali Rao: Left to run, an account like that costs a colleague his week, and the drive has to be rebuilt from backup before the team can work.
            Anjali Rao: To whoever's inside, a trusted account is one its own colleagues won't question, and the quiet between the click and the report is when they spend it.
        }
        ~ kit_ca08_host_said = true
    - else:
    {
    - episode_e8_after_the_click_defend_complete:
        Anjali Rao: That's both sides done. Whatever the sign, report it and let the team act. Nobody's ever in trouble for reporting.
    - kit_ca08_response != "" and not kit_ca08_reported:
        -> rehearsal
    - kit_ca08_reported:
        Anjali Rao: Back to the kiosk when you're ready. Ayaan's account is next.
    - else:
        Anjali Rao: Welcome to Quayholt. Everyone clicks something eventually, so today is about the hour after, and how one quick report changes the ending.
        Anjali Rao: First you sit in the stranger's chair, signed in as Hana Novak, a claims handler whose sign-in page asked her twice. You get one hour, one move at a time.
        Anjali Rao: Then you swap. You'll see what Hana did, and what she could have done at the same minute.
        Anjali Rao: Start at the kiosk. I'll be here when you're done.
    }
    }
}
+ [Thanks, Anjali.]
    Anjali Rao: Any time.
    ~ hub_quiet = true
    #exit_conversation
    -> hub

// The rehearsal after the first-hour scene. Nobody is told off on any branch.
=== rehearsal ===
Anjali Rao: Let's say it out loud. I'm the service desk, you're Hana, and it's the minute you noticed. Ring me.
- (open)
+ ["At ten to three I signed in through an email link. It asked twice."]
    Anjali Rao: That's all I need to start. Resetting your password and signing you out everywhere now.
    -> since
+ ["I think I've done something stupid. My email's being weird."]
    Anjali Rao: Okay. What happened, exactly, and when? What did you click?
    Anjali Rao: Every one of those questions is a minute or two that somebody else still has your account, so start with what you clicked and when.
-
Anjali Rao: Did you type your password into it?
+ ["Yes, I did."]
    Anjali Rao: Thank you. That tells me to reset it and sign everything out now.
+ ["I don't think so."]
    Anjali Rao: Then I'll treat it as a yes. That's the safe way round.
- (since)
Anjali Rao: And since then, what have you done?
+ ["Nothing. It's as it was."]
    Anjali Rao: Good. Leave it just like that.
+ ["I shut the laptop down to be safe."]
    Anjali Rao: Leave it on and leave the email where it is. We use both to find everyone else that page caught.
-
{ kit_ca08_response != "tell":
    Anjali Rao: Your first move as Hana wasn't to ring, and for most people it isn't. Nobody's in trouble for that. Ringing at the first sign is what ends the hour early.
}
Anjali Rao: A good report says what you saw, when, and what you've done since. Now back to the kiosk. Ayaan's account is next.
~ kit_ca08_said = true
~ kit_ca08_reported = true
~ hub_quiet = true
#exit_conversation
-> hub
