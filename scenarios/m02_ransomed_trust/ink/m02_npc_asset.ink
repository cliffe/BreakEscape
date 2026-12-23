// ===========================================
// ACT 3 NPC: Graham Reeves -- Night Security Supervisor / ENTROPY inside asset
// Mission 2: Ransomed Trust
//
// The polite man who has been helpful all night. He authorised the fire drill
// that put ENTROPY's device on the LAN six weeks ago, and he is the one who
// rang security control and pulled the player's booking -- which is the
// mission's midpoint turn paying off in the villain's own mouth.
//
// Gated reveal: he stays in cover until insider_identified -- which the player
// sets by naming him (to HaX, or here: "You're badge SC-4471."). If the player
// never names him, he confronts them at the press terminal and walks out, so the
// thread always resolves. Pass 4: that ambush is a walk-out, not a fight, and it
// is what sets mission_complete (the terminal defers it via awaiting_ambush), so
// the debrief can no longer start on top of it.
//
// He is IMMOVABLE by design -- an ideological convert who came prepared to be
// caught. The player's choices at the confrontation therefore set STANCE, not
// outcome, and each one is recorded and read back in the debrief.
// ===========================================

EXTERNAL player_name()

// Synced from globalVars by engine at call-open
VAR ransom_decision_made = false // Synced scenario global
VAR insider_identified = false
VAR insider_confronted = false
VAR cover_burned = false
VAR cover_restored = false
VAR insider_method_confirmed = false
VAR bernie_vouched = false
VAR gary_protected = false
VAR insider_badge_id_found = false
VAR inspected_asset_post = false
VAR read_night_rota = false // Synced: the player has read the Security Office night rota (a second source for this post)
VAR exposed_hospital = false
VAR relay_decision_sent = false // Synced: the relay decision has gone (sent or kept quiet); the report can no longer change, so "You go public" is not offered
VAR awaiting_ambush = false
VAR mission_complete = false

VAR cover_probed = false
VAR asked_guarding = false
VAR asked_plainclothes = false
VAR asked_badge = false
VAR asked_whose_post = false // local, saved: he has answered the post question once
VAR asked_drill_doors = false
VAR read_handover_board = false
VAR reeves_safe_opened = false // Synced: the player has read the drill override form from the wall safe
VAR asked_override_form = false
VAR named_to_his_face = false // local, saved: the player named him here, not to HaX, so the confrontation opener can say so

=== start ===
// Before the confronted check: the ambush sets insider_confronted as it starts, so
// an ambush interrupted by a reload must still be resumable here.
{awaiting_ambush and not mission_complete:
    -> press_terminal_ambush
}
{insider_confronted:
    -> already_resolved
}
{insider_identified:
    -> confrontation
}
// Round 2 (CF-H): the introduction plays once.
{cover_friendly:
    -> cover_return
}
-> cover_friendly

=== cover_return ===
Graham Reeves: Still here. What can I do for you?
-> cover_hub

// ===========================================
// COVER -- before identification
// ===========================================

=== cover_friendly ===
#set_global:reeves_known:true
Narrator: He stands beside the comms relay, hands loosely clasped, like a man who has stood in exactly that spot for a very long time and doesn't mind.

{cover_burned:
    Graham Reeves: I gather there was some confusion about your booking. Sorted now, is it?
- else:
    Graham Reeves: You'll be the consultant Dr Kim brought in.
}

Graham Reeves: Graham Reeves, night security supervisor. I've the comms watch while the systems are down.

Graham Reeves: Anything going out on that relay, I log it first. Just process.

-> cover_hub

=== cover_hub ===
// HaX can be told his name while this chat is parked here, so start's test is repeated
{insider_identified and not insider_confronted: -> confrontation}
// Round 3: one question covers the post and the plain clothes, to keep the hub short.
+ {not asked_guarding} [What are you guarding in here, and why no uniform?]
    -> cover_guarding

+ {cover_burned and not cover_restored and not cover_probed} [Somebody told security control I was never booked in. Any idea who?]
    -> cover_probe

// Round 2 (re-review M1): accusing him needs the duty sheet that ties the badge to
// this post. Without it the player can only probe, and he deflects.
// Playtest loop round 1 (A10): the number comes only from Ghost's log (flag 4), and the
// post log must be read too; cover_burned keeps him from being taken before his call.
// R4 M2: the post log is the only document that opens this (the rota lists one badge, not
// this post's). A player with the number and no post log gets one plain answer instead of
// "Nothing for now". Shown where the deflection below is not (its mirror condition), so
// the hub never carries two versions of the same question. Asked once: he has nothing to add.
+ {cover_burned and insider_badge_id_found and not inspected_asset_post and (asked_badge or read_night_rota or reeves_safe_opened) and not asked_whose_post and not insider_identified} [Ghost's log gives me a number. Whose post is it?]
    ~ asked_whose_post = true
    Graham Reeves: It'd be on the post's own log. I wouldn't know.
    -> cover_hub

+ {cover_burned and insider_badge_id_found and inspected_asset_post and not insider_identified} [Ghost's log names badge SC-4471. That's this post's badge.]
    -> name_him

// Round 1 (A10): feeds the red herring. He points at Val, and he lies.
+ {read_handover_board and not asked_drill_doors and not insider_identified} [Friday's drill ran on a security override. Whose?]
    ~ asked_drill_doors = true
    Graham Reeves: Doors are Officer Okonkwo's department. Corridor, keys, the fire panel.
    Graham Reeves: I watch a telephone. I couldn't open a door in this building if I tried.
    -> cover_hub

+ {reeves_safe_opened and not insider_identified and not asked_override_form} [Your name's on the drill overrides. Both of them. Nobody approved either.]
    ~ asked_override_form = true
    Graham Reeves: Somebody has to sign for these things when nobody else will. That's all a supervisor is, really.
    Graham Reeves: You've been in Val's office. I'd put that back where you found it.
    -> cover_hub

+ {insider_badge_id_found and not inspected_asset_post and not read_night_rota and not reeves_safe_opened and not insider_identified and not asked_badge} [SC-4471. Whose badge is that?]
    ~ asked_badge = true
    Narrator: He doesn't look at the relay. He looks at the door.
    Graham Reeves: I couldn't tell you. Officer Okonkwo keeps the rota, badge numbers and all.
    -> cover_hub

+ [Nothing for now.]
    {ransom_decision_made:
        Graham Reeves: The wards are coming back, I hear. Good.
    - else:
        Graham Reeves: Do get those wards back, won't you. People are relying on it.
    }
    #exit_conversation
    -> DONE

=== cover_guarding ===
~ asked_guarding = true

Graham Reeves: The relay, principally. It's the only line to the region that still works.

Graham Reeves: Ambulance diverts, transfers, the other trusts, the press office. It all goes through that box tonight, so somebody stands by it.

Graham Reeves: So what leaves this room is the whole picture, or nothing at all.

-> cover_plainclothes

=== cover_plainclothes ===
~ asked_plainclothes = true

Graham Reeves: As for the suit, crisis protocol. A uniform in a corridor makes people ask what's happened, and then you've a queue of anxious relatives.

Graham Reeves: I've held this post since the summer. I know this building better than most who work in it. That's just what nights do to you.

-> cover_hub

=== cover_probe ===
~ cover_probed = true

Graham Reeves: How very odd. #delivery: perfectly composed, giving nothing away

Graham Reeves: In fairness to control, they've no way of confirming anybody tonight. A phone call and a paper book, both only as good as whoever last touched them.

Graham Reeves: If somebody wanted to make a person disappear tonight, they wouldn't need to be clever. They'd need a telephone.

* [That's a very complete answer for someone hearing it for the first time.]
    Graham Reeves: ...I've been in security a long while.
    Graham Reeves: You get so you can see how a thing was done. It's an unattractive habit.
    -> cover_hub

* [Thanks. I'll bear it in mind.]
    Graham Reeves: Do.
    -> cover_hub

// The player's own deduction, made to his face (pass 4). No HaX text follows: his confession and the task toast confirm it.
=== name_him ===
~ named_to_his_face = true
~ insider_identified = true
#set_global:insider_identified:true
#complete_task:unmask_identify
-> confrontation

// ===========================================
// CONFRONTATION -- insider_identified
// ===========================================

=== confrontation ===
{named_to_his_face:
    Narrator: You say the badge number out loud. SC-4471. The fire drill nobody scheduled.
- else:
    Narrator: You tell him you know whose post it is. SC-4471. The fire drill nobody scheduled.
}

Narrator: He stops smiling.

Graham Reeves: So you did the work.

{cover_burned:
    -> confrontation_the_call
}
-> confrontation_why

=== confrontation_the_call ===
Narrator: He tilts his head at the wall phone.

Graham Reeves: I rang control from that phone and told them there was no consultant booked. That was all.

Graham Reeves: No violence. Nothing anyone could charge me with. I removed your standing.

Graham Reeves: Someone with no standing spends the night explaining themselves in corridors instead of reading logs.

{insider_method_confirmed:
    Graham Reeves: You'll have read what they wrote about me. The method was mine. I offered it.
}

* [It cost me twenty minutes.]
    Graham Reeves: Twenty minutes, with the fuel running down.
    Graham Reeves: Nobody writes up twenty minutes lost to a mix-up. That's why it works.
    -> confrontation_why

* [You've stood here all night being helpful, after you'd sabotaged me.]
    Graham Reeves: Yes.
    Graham Reeves: I've been helpful to this entire hospital all night. You're the first person who's noticed it was deliberate.
    -> confrontation_why

* {bernie_vouched} [It didn't work. Bernie put her own name against mine.]
    Narrator: For the first time tonight, he looks surprised.
    Graham Reeves: ...Bernadette did that.
    Graham Reeves: All those nights, and she never once made me sign her book. I took that for laziness.
    -> confrontation_why

=== confrontation_why ===
* [You held the door open for people who put a ward on generators.]
    Graham Reeves: I held a door open. Be precise about that. Everyone in this building held one, and none of them will be asked about it.
    Graham Reeves: You'll be thinking money.
    -> monologue_1

* [You've held this post since the summer and you sold it.]
    Graham Reeves: Money. That's the first guess, always.
    -> monologue_1

* [I don't need why. I need you away from that relay.]
    Graham Reeves: You'll get the why anyway. It's the only part of this I'm here for.
    Graham Reeves: You'll be thinking money.
    -> monologue_1

=== monologue_1 ===
Graham Reeves: Do you know what this hospital pays a night supervisor to hold a building full of sick people together?

Graham Reeves: Not enough to be listened to. Gary Whitlock asked all summer for a backup server, and I stood outside that boardroom while they noted it.

Graham Reeves: I've been raising things since the day I arrived. I was told to mind my post.

* [Being ignored doesn't give you licence.]
    Graham Reeves: No. I didn't ask for one.
    -> monologue_2

* [So they came along and listened.]
    Graham Reeves: They asked about my own building and wrote the answers down. Do you know how long it had been?
    -> monologue_2

* [Gary was ignored too. He wrote seven emails. He didn't do this.]
    Graham Reeves: No. He waited to be listened to. In a day or two they'll sack him for it.
    -> monologue_2

=== monologue_2 ===
Graham Reeves: "Recruited" is the word everyone reaches for. They agreed with me. That's all.

Graham Reeves: The board built it. I only stopped it being invisible.

-> confrontation_choice

// ===========================================
// FOCUSED CHOICE -- stance, not outcome
// ===========================================

=== confrontation_choice ===
Graham Reeves: So. You've found me. What happens now is your call, agent.

+ [Quietly. You're under arrest. SAFETYNET has you.]
    -> choice_arrest

+ {not exposed_hospital and not relay_decision_sent} [You go public. Your name, alongside every one of theirs.]
    -> choice_expose

+ [I'm done talking. Explain it to SAFETYNET.]
    -> choice_handover

+ [You don't walk out of here.] #color:red
    -> choice_hostile

=== choice_arrest ===
~ insider_confronted = true
Graham Reeves: No fuss. Good.

Graham Reeves: I told them a fuss was beneath the point.

Graham Reeves: The point is that nobody in this sector can say they didn't know.

Narrator: He offers his wrists without being asked.

{gary_protected:
    Graham Reeves: The IT lad. Whitlock.
    Graham Reeves: If you've really put his warnings on the record, then something came of tonight I couldn't manage on my own. I'd like that noted.
}

#set_global:reeves_stance:quiet
#set_global:insider_confronted:true
#set_global:insider_asset_arrested:true
#exit_conversation
-> DONE

=== choice_expose ===
~ insider_confronted = true
Graham Reeves: Publish it?

Graham Reeves: Then publish all of it. My name against the board's, same paragraph, same size type.

Graham Reeves: Let the readers decide which of us they're angrier at. I suspect it won't be me.

Narrator: You log his name into the evidence package and radio SAFETYNET to collect him. He stays where he is.

#set_global:reeves_stance:public
#set_global:insider_confronted:true
#set_global:insider_asset_arrested:true
#set_global:insider_asset_exposed:true
#exit_conversation
-> DONE

=== choice_handover ===
~ insider_confronted = true
Graham Reeves: Straight to the agency. Cleaner.

Graham Reeves: Fewer chances for either of us to say something we actually mean.

Narrator: You signal SAFETYNET. Reeves sits at the boardroom table, folds his hands, and waits.

#set_global:reeves_stance:handover
#set_global:insider_confronted:true
#set_global:insider_asset_arrested:true
#exit_conversation
-> DONE

=== choice_hostile ===
~ insider_confronted = true
Narrator: He steps back from the relay.

Graham Reeves: Then we're past talking.

// G5d: nothing before this teaches the open window, and mashing punch loses fast. One plain line (BE0, 18 Dec).
Narrator: He moves like a man who's been trained. Block his swing, then hit him while he's open.

#hostile:night_security_supervisor
#set_global:reeves_stance:hostile
#set_global:insider_confronted:true
#set_global:insider_hostile:true
#exit_conversation
-> DONE

// ===========================================
// PRESS-TERMINAL AMBUSH -- insider never identified
// Fires from eventMapping when decide_hospital_exposure completes
// ===========================================

=== press_terminal_ambush ===
~ insider_confronted = true
#set_global:insider_confronted:true
#set_global:insider_ambushed:true
{cover_friendly:
    Narrator: You close the relay. Behind you, unhurried, Graham Reeves steps between you and the door.
- else:
    Narrator: You close the relay. Behind you, unhurried, a man in a plain suit, who was by the relay when you came in, steps between you and the door.
}

Graham Reeves: You'd have left here thinking it was careless budgeting. It wasn't.

Graham Reeves: I'm the man who made sure it ran on schedule. Badge SC-4471. A fire drill six weeks ago that facilities never called.

Graham Reeves: And the telephone call, which I imagine cost you a good deal of your night.

// R4 m3: the reason he gives himself up. Tenure per STORY_FACTS (on nights since July), not "years".
Graham Reeves: On nights since July. Overtime nobody paid, on a post the rota doesn't even give a name.

// Round 2: one reply for the player before he goes. Every answer ends the same way. R3 n3 cut the "You won't get far." reply choice.
* [Go for the door.]
    Graham Reeves: You'd have to be quicker than I planned for. #delivery: dry, flat
    Narrator: He's closer to it than you are.
* [Say nothing.]
    Graham Reeves: That's fair. I'd have nothing to say to me either.
-
Narrator: You move half a second too late. He's through the door, and by the time you reach the corridor it's empty.

#set_global:insider_asset_escaped:true
#set_global:mission_complete:true
#exit_conversation
-> DONE

// ===========================================
// RESOLVED
// ===========================================

=== already_resolved ===
Narrator: Reeves waits with his hands folded. He has nothing more to say to you.
#exit_conversation
-> DONE
