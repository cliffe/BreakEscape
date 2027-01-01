// Joan Kettering, chief engineer, on the player's phone (contact joan_phone, inRoom joan). Not wired in yet.
// Plan: tmp/handover/se1/PHONE_CALL_PLAN.md sections 1, 2 and 8. Sticky choices only; same words in every game.
// She never does anything by phone, for anyone: she likes to see who she's dealing with. Researched lines
// (se_intel_s_joan_years from her job answer, se_intel_s_joan_dials from her first greeting) warm her, and she says
// plainly it is the phone, not the caller. She gives nothing and sets nothing.

VAR se_intel_s_joan_years = false
VAR se_intel_s_joan_dials = false
// Story stage (mission globals her room ink also reads): the last act under way, or a fight with her.
VAR pq_finale = false
VAR s_joan_fought = false
// Said in this call (reset at each pick-up).
VAR c_years = false
VAR c_dials = false
VAR c_running = false

// Silent home stub: the thread shows only past calls and the Call button.
=== start ===
+ [(Close.)]
    -> start

=== call_joan ===
// lint: call-knot
~ c_years = false
~ c_dials = false
~ c_running = false
{
- s_joan_fought:
    #exit_conversation
    Joan Kettering: I've nothing to say to you.
    -> DONE
- pq_finale:
    #exit_conversation
    Joan Kettering: Not now. My engine needs me.
    -> DONE
}
Joan Kettering: Engine control. Who's this, and what do you want?
-> open

= open
+ {not se_intel_s_joan_years} [Ask about her engine #kind:say #needs:se_intel_s_joan_years #needs_reason:needs_phone_joan_years]
    -> open
+ {se_intel_s_joan_years} [Twenty years on one engine? I'd love to hear about her. #kind:say]
    -> years
+ {not se_intel_s_joan_dials} [Put her mind at rest #kind:say #needs:se_intel_s_joan_dials #needs_reason:needs_phone_joan_dials]
    -> open
+ {se_intel_s_joan_dials} [I've kept my hands off your dials, I promise. #kind:say]
    -> dials
+ [It's the bridge. We need more revs, now. #kind:trick]
    #exit_conversation
    Joan Kettering: The bridge has its own voice, and that's not it. I decide the revs. Night, love.
    -> DONE
+ [Sorry to bother you. #kind:leave]
    -> bye

= years
~ c_years = true
Joan Kettering: Would you, now. Then come down and listen to her. She sounds like nothing at all down a phone.
-> warm

= dials
~ c_dials = true
Joan Kettering: Good. Keep it that way and we'll get on fine.
-> warm

// Warmed up. The ask (always no, kindly, her own reason), the other researched line if held and not said yet,
// small talk, goodbye.
= warm
+ [Could you help me with something, over the phone? #kind:ask]
    #exit_conversation
    Joan Kettering: No. I like to see who I'm dealing with, and I can't see you. Same for everyone. Come down to engine control and ask me.
    -> DONE
+ {se_intel_s_joan_years and not c_years} [Twenty years on one engine? I'd love to hear about her. #kind:say]
    -> years
+ {se_intel_s_joan_dials and not c_dials} [I've kept my hands off your dials, I promise. #kind:say]
    -> dials
+ {not c_running} [How's she running tonight? #kind:ask]
    ~ c_running = true
    Joan Kettering: Sweet as anything. Hear that hum? No, you can't, you're on the phone.
    -> warm
+ [I'll let you get on. #kind:leave]
    -> bye

= bye
#exit_conversation
Joan Kettering: Aye. Back to it, then.
-> DONE
