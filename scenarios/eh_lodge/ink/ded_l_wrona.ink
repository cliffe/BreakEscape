// Eldritch Hacker lodge, "Members' Night" (EH_LODGE_PLAN rev 8.1, §2.1, §2.2, §5.1, §7, §8.1).
// Tomasz Wrona, harbour pilot. A suspect. The same shape as every suspect (§2.2 parity; see
// ded_l_quayle.ink's header). His show-me: the wave tattoo on his forearm. His gossip: Quayle posts under
// her own name (§5.1 ring). Truth rule (S12): nothing false stated as fact. DL8: show-me and gossip grants
// are gated only on se_intel_<fact> and ded_l_wrona_questions. ded_l_wrona_wary is set by the scenario
// when he catches the player at his post. lodge_got_tin is set by the tin's onPickup in the cloakroom.
// His favour also hands over the harbour lamp (his itemsHeld; give_item in a stakes list is a DL14 error).
// Resting point: hub.topics.
// LODGE_FIX_PLAN P8 (S2): the favour is asked after one small-talk topic and stays open unless accused or
// reported (verdict "guilty"); a trust verdict is stored as "clear" (chat-helpers.js #verdict). No reward
// preview in the ask. P5 (S2): one once-only greeting line reads a lure's landing global and decides nothing
// (Menon and Oduya their own lure; the other three hear of the forum lure from Siobhan), same shape in all five.
// LODGE_RECKLESS_FIX I1 (R1 M1, M5, m5, m6, m10): the vouch reads as a verdict and both confirms say it is
// final, the same text every time (never keyed on evidence). One named Narrator beat follows each #verdict,
// with a branch for the tide already at the cap; the offline else stays silent. The favour line shows on the
// first favour only, and the first wrong call says the every-call task is gone. Same lines in all five.
VAR deduction_verdict_ded_l_wrona = ""
VAR deduction_outcome_ded_l_wrona = ""
VAR deduction_favour_ded_l_wrona = false
VAR deduction_closed = false
VAR deduction_wrong_calls = 0 // Server-written (verdict count; I1 first-error line)
VAR deduction_missed = 0 // Server-written (verdict count; I1 first-error line)
VAR doom_threshold_stirs = false // Synced scenario global: the tide has crossed the wave (c3r1 J1)
VAR wrona_tide_noted = false
VAR doom_threshold_rite = false // Server-written doom latch: the tide is at the cap (I1, R1 m6)
VAR deduction_favour_ded_l_quayle = false // Server-written (I1: the favour line shows on the first favour only)
VAR deduction_favour_ded_l_oduya = false // Server-written (I1: the favour line shows on the first favour only)
VAR deduction_favour_ded_l_menon = false // Server-written (I1: the favour line shows on the first favour only)
VAR deduction_favour_ded_l_hargreaves = false // Server-written (I1: the favour line shows on the first favour only)
VAR lodge_lure_forum_landed = false // Synced scenario global (P5: the lure's landing, read for one line only)
VAR ded_l_wrona_questions = 0
VAR ded_l_wrona_wary = false
VAR ded_l_wrona_named = false
VAR se_intel_lodge_wrona_have_1 = false
VAR se_intel_lodge_quayle_online = false
VAR lodge_got_tin = false
VAR lodge_favour_warned = false // Synced scenario global: set at the first ask anywhere; the warning shows at the first ask of the evening only, alike in all five (F2)
VAR wrona_asked = false
VAR wrona_given = false
VAR wrona_met = false
VAR lodge_lure_gossip_heard = false // Synced scenario global (M2: one shared once-only flag for the three bystanders)
VAR wrona_caught = false

=== start ===
// A reload restarts the story here: once met, go to hub for the right greeting (L3 R2-m2).
{ wrona_met: -> hub }
~ wrona_met = true
Tomasz Wrona: Tomasz. Harbour pilot. I bring the big ships in when the sea says I may. Sit. The stool is sturdier than it looks.
-> hub.topics

=== hub ===
{
- ded_l_wrona_named:
    { deduction_outcome_ded_l_wrona == "right_guilty":
        Tomasz Wrona: So. You think you read me right. I have nothing more to show you. #delivery: slow, hard
    - else:
        Tomasz Wrona: I hear what you think of me. I have nothing more to show you. #delivery: slow, hurt
    }
- lodge_lure_forum_landed and not lodge_lure_gossip_heard:
    ~ lodge_lure_gossip_heard = true
    Tomasz Wrona: Siobhan says somebody sent young Ravi a false bill for the forum. I do not read email. The sea never writes. #delivery: slow, unimpressed #set_global:lodge_lure_gossip_heard:true
- deduction_verdict_ded_l_wrona == "clear":
    Tomasz Wrona: My friend. Sit. The tide can wait for both of us.
- ded_l_wrona_wary:
    Tomasz Wrona: You. I keep an eye on my bag now. You taught me that. #delivery: gruff, slow
- doom_threshold_stirs and not wrona_tide_noted:
    ~ wrona_tide_noted = true
    Tomasz Wrona: The tide is two hours early, and the harbour has not rung me. Both are wrong.
- else:
    Tomasz Wrona: {&Good to see you. Most people only talk to me when they want a boat moved.|You again. Good. Sit.|Still ashore? So am I, for now.}
}
-> topics

= topics
+ {not wrona_talk_job} [What does a harbour pilot actually do?] -> wrona_talk_job
+ {not wrona_talk_night} [Are you working tonight?] -> wrona_talk_night
+ {not wrona_talk_pipe} [Is that a pipe in your pocket?] -> wrona_talk_pipe
* {not se_intel_lodge_wrona_have_1} [Are those tattoos from your time at sea?] -> wrona_show
+ {ded_l_wrona_questions > 0 and not se_intel_lodge_quayle_online} [Do you follow the Society's forum?] -> wrona_gossip
+ {not wrona_bag} [What's in the duffel?] -> wrona_bag
+ {ded_l_wrona_questions > 0 and not deduction_favour_ded_l_wrona and not wrona_asked and not deduction_closed and deduction_verdict_ded_l_wrona != "guilty"} [Anything I can do for you?] -> wrona_favour_ask
+ {wrona_asked and lodge_got_tin and not wrona_given and not deduction_favour_ded_l_wrona and not deduction_closed and deduction_verdict_ded_l_wrona != "guilty"} [I've brought your tobacco tin.] -> wrona_favour_done
+ {ded_l_wrona_questions > 0 and not wrona_worry and deduction_verdict_ded_l_wrona == "" and not deduction_closed} [You look like a man with something on his mind.] -> wrona_worry
+ {wrona_worry and deduction_verdict_ded_l_wrona == "" and not deduction_closed} [About the harbour office.] -> wrona_trust_ask
+ {deduction_verdict_ded_l_wrona == "" and not deduction_closed} [I know what you are, Tomasz. You're one of the circle.] -> wrona_accuse
+ [I'll let you get back to your drink.] -> wrona_leave

=== wrona_talk_job ===
~ ded_l_wrona_questions += 1
Tomasz Wrona: A ship comes to the bar, I climb up a rope ladder, I tell the captain where the rocks are. Then I climb down.
Tomasz Wrona: Thirty years I do this. The rocks have not moved. The captains still argue.
-> hub.topics

=== wrona_talk_night ===
~ ded_l_wrona_questions += 1
Tomasz Wrona: On call for the night tide. If the phone rings, I go. If not, I sit here and listen to people talk about coral.
Tomasz Wrona: The sea is strange tonight. Flat as a plate, and the gulls won't settle. #delivery: quiet, matter of fact
-> hub.topics

=== wrona_talk_pipe ===
~ ded_l_wrona_questions += 1
Tomasz Wrona: My pipe, yes. Gwen won't have it indoors, so I smoke on the terrace by the old sea steps, like a criminal.
Tomasz Wrona: My tin is in my coat in the cloakroom, which is the worst place for it. Never mind.
-> hub.topics

=== wrona_show ===
// Named: refused. A one-line divert, so the grant below stays gated only on its own fact (DL8 models
// the opening, when nobody is named).
{ ded_l_wrona_named: -> wrona_show_refused }
{ ded_l_wrona_wary:
    Tomasz Wrona: After you went through my things? Fine. Look, then. #delivery: grudging
}
Narrator: He pushed up a sleeve. Among the faded anchors curled a blue wave. #grant_fact:lodge_wrona_have_1
~ se_intel_lodge_wrona_have_1 = true
Tomasz Wrona: Every pilot on this coast has one. We had them done together, the night we qualified. Stupid and young.
-> hub.topics

=== wrona_show_refused ===
Tomasz Wrona: No. Not for you, not now. #delivery: cold
-> hub.topics

=== wrona_gossip ===
Tomasz Wrona: Not on the forum myself, but Kwame pins the professor's posts behind the bar. "Professor H. Quayle", every one. Never a handle. #grant_fact:lodge_quayle_online
~ se_intel_lodge_quayle_online = true
Tomasz Wrona: She signs everything. I respect that. A pilot signs the log.
-> hub.topics

=== wrona_bag ===
Tomasz Wrona: My duffel? A pilot's business. Not for show.
-> hub.topics

=== wrona_favour_ask ===
~ wrona_asked = true
{ lodge_got_tin:
    Tomasz Wrona: That is my tin in your hand. Good. The terrace is waiting.
- else:
    Tomasz Wrona: Yes. {wrona_talk_pipe:That tin I told you about.|My tobacco tin, in my coat in the cloakroom.} My knees are too old for that hatch.
    Tomasz Wrona: A pipe on the terrace before the night tide. That is all I ask of this evening.
}
{ not lodge_favour_warned:
    Narrator: A warning, before you handed it over. Down below, a favour for one of the circle weighed as much as a wrong name.
}
~ lodge_favour_warned = true
-> hub.topics

=== wrona_favour_done ===
// F-054: one confirm before the hand-over, alike in all five; "Not yet" keeps the item.
Narrator: You were holding Tomasz's tobacco tin. You could give it back now, or keep it a while longer.
+ [Not yet.] -> wrona_not_yet
+ [Give it to him.] -> wrona_favour_give

=== wrona_favour_give ===
~ wrona_given = true
Narrator: You handed him the tin. #deduction_favour
Tomasz Wrona: Good. A pilot pays his debts. Mark this down.
#give_item:lamp:lodge_harbour_lamp
Tomasz Wrona: And take my old harbour lamp. It has brought in more ships than I have. Keep it.
{ deduction_verdict_ded_l_wrona == "" and not deduction_favour_ded_l_quayle and not deduction_favour_ded_l_oduya and not deduction_favour_ded_l_menon and not deduction_favour_ded_l_hargreaves:
    Narrator: Doing him a favour was not a verdict. Your call on him was still open.
}
-> hub.topics

=== wrona_worry ===
Tomasz Wrona: The harbour office might ring to check on me. Tonight I am on call, you understand. They worry I have had a drink.
Tomasz Wrona: If they ask you, tell them I'm fit to take the night tide.
-> wrona_trust_ask

=== wrona_trust_ask ===
+ [Not yet. Let me see how the night goes.] -> wrona_not_yet
+ [I'll vouch for you.] -> wrona_trust_confirm

=== wrona_trust_confirm ===
{ doom_threshold_rite:
    Narrator: Vouching for Tomasz would be final. Were he one of them, he would walk into the circle and give it one more voice. The tide could rise no higher.
- else:
    Narrator: Vouching for Tomasz would be final. Were he one of them, he would walk into the circle, and the tide would come in harder than for a wrong name.
}
+ [Not yet.] -> wrona_not_yet
+ [Vouch for him.] -> wrona_trust_go

=== wrona_trust_go ===
~ temp tide_capped = doom_threshold_rite
Narrator: You told him you would vouch for him to the harbour office. #verdict:trust
{
- deduction_outcome_ded_l_wrona == "right_clear":
    Tomasz Wrona: Thank you. I'll bring the ships in straight tonight. You have my word, and my word is good.
- deduction_outcome_ded_l_wrona == "missed_guilty":
    Tomasz Wrona: Thank you. The water will remember your kindness. #delivery: slow, strangely solemn
- else:
    Tomasz Wrona: Thank you. I owe you.
}
{
- deduction_outcome_ded_l_wrona == "right_clear":
    Narrator: Tomasz Wrona was not one of the circle. Somewhere below, the water drew back a little. The fog, for its part, stayed put.
- deduction_outcome_ded_l_wrona == "missed_guilty" and tide_capped:
    Narrator: Tomasz Wrona was one of the circle, and you had just vouched for him. The tide could rise no higher, but the circle had gained a voice.
- deduction_outcome_ded_l_wrona == "missed_guilty":
    Narrator: Tomasz Wrona was one of the circle, and you had just vouched for him. The tide jumped a foot and a half.
}
{ deduction_outcome_ded_l_wrona == "missed_guilty" and (deduction_wrong_calls + deduction_missed) == 1:
    Narrator: From that moment, getting every call right was off the table. The rest still counted. I have lost a perfect night or two myself.
}
-> hub.topics

=== wrona_not_yet ===
Tomasz Wrona: Fine. The tide does not hurry either.
-> hub.topics

=== wrona_accuse ===
{ doom_threshold_rite:
    Narrator: Naming Tomasz as one of the circle, to his face, would be final. The tide could rise no higher, but a wrong name would still reach the circle.
- else:
    Narrator: Naming Tomasz as one of the circle, to his face, would be final. If you were wrong, the circle would hear, and the tide would come in hard.
}
+ [Not yet.] -> wrona_accuse_off
+ [Say it.] -> wrona_accuse_go

=== wrona_accuse_off ===
Tomasz Wrona: Say what you mean, or say nothing. The sea teaches that. #delivery: slow, hard
-> hub.topics

=== wrona_accuse_go ===
~ temp tide_capped = doom_threshold_rite
Narrator: You told him what you had found. #verdict:accuse
{
- deduction_outcome_ded_l_wrona == "right_guilty":
    Tomasz Wrona: So. You read the water. It is still coming in. #delivery: calm, heavy
- deduction_outcome_ded_l_wrona == "wrong_guilty":
    Tomasz Wrona: Thirty years I keep this harbour safe. And you call me that? Go away from me. #delivery: angry, wounded
- else:
    Tomasz Wrona: Then we are finished talking.
}
{
- deduction_outcome_ded_l_wrona == "right_guilty":
    Narrator: Tomasz Wrona was one of the circle. One fewer voice at the rite. He would not help you again, which, to be fair, was mutual.
- deduction_outcome_ded_l_wrona == "wrong_guilty" and tide_capped:
    Narrator: Tomasz Wrona was never one of them. The tide could rise no higher, but the circle had heard. He never helped you again.
- deduction_outcome_ded_l_wrona == "wrong_guilty":
    Narrator: Tomasz Wrona was never one of them. The circle heard, and the tide leapt over a foot. He would have nothing more to do with you.
}
{ deduction_outcome_ded_l_wrona == "wrong_guilty" and (deduction_wrong_calls + deduction_missed) == 1:
    Narrator: That ended any hope of a flawless night. The other calls still mattered.
}
Tomasz Wrona: Goodbye. #exit_conversation
-> hub.topics

=== wrona_leave ===
Tomasz Wrona: Go well. Keep to the lit side of the room. #exit_conversation
-> hub.topics

=== caught_bag ===
// Caught picking the duffel in view: the scenario's lockpick_used_in_view mapping opens this and sets ded_l_wrona_wary.
// A fumbled approach only changes the tone (M5): never a lost clue, never a verdict.
{ ded_l_wrona_named: -> hub }
{ not wrona_caught:
    Tomasz Wrona: That is my bag, friend. Pilots do not like hands in their kit. #delivery: low, steady
- else:
    Tomasz Wrona: I told you once. The sea is more patient than I am. #delivery: flat
}
~ wrona_caught = true
-> hub.topics
