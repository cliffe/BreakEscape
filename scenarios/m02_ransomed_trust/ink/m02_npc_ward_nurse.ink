// ===========================================
// ACT 1 NPC: Sister Aoife Doyle -- Ward Sister
// Mission 2: Ransomed Trust
//
// Sister Doyle is the mission's conscience. She does not care about ENTROPY,
// the board, or your cover story. She cares that she is running six critical
// beds off a clipboard.
//
// She rewards ENGAGEMENT WITH THE PATIENTS AS PEOPLE:
//   showed_empathy -> she volunteers the safe override outright, and later
//     will hand over an agency lanyard when your cover is burned.
//   otherwise      -> she tells you to go and look it up yourself. The code is
//     independently discoverable (founding plaque, Kim's diary) and there is a
//     pin-cracker in the storage room, so the cold player loses a shortcut and
//     a friend, never the mission.
// ===========================================

EXTERNAL player_name()

VAR influence = 0
VAR showed_empathy = false
VAR spoke_about_patients = false
VAR spoke_about_manual = false
VAR spoke_about_timeline = false
VAR gave_lanyard = false
VAR reached_security_office = false // Synced scenario global: the player has been through Val's office; the lanyard no longer helps
// Pass 4 dialogue: a re-talk re-navigates to hub, so the hub carries the return
// greeting (and the burned-cover beat). hub_quiet skips it once after a reply or a goodbye.
VAR hub_quiet = false
// Once flags for the Bed 2 lines (ink-local, saved with the conversation), and two for a player who first speaks to her after the strike.
VAR doyle_said_died = false
VAR doyle_said_saved = false
VAR doyle_said_back = false
VAR doyle_late_first = false
VAR doyle_met_late = false

// Synced from globalVars by engine at call-open
VAR cover_burned = false
VAR cover_restored = false
VAR offline_keys_recovered = false
// Ward 3 strike (S7a): synced scenario globals. While the pump crisis is live she works Bed 2 and
// says one line; during the arrest window (arrested, not yet back) she says another.
VAR bed2_crisis_live = false
VAR bed2_arrested = false
VAR bed2_back = false
// Set when port 17 is pulled: Ghost loses the ward, so the lights come back up (S7d).
VAR ghost_clinical_cut = false
VAR bed2_saved_at_bed = false
VAR patient_bed2_deceased = false
VAR ransom_decision_made = false
VAR ward_recovering = false // Synced scenario global: a route has restored the wards
VAR bed2_failing = false // Synced scenario global: PX part B M11
VAR bed2_found_by_doyle = false // Synced scenario global: the ward found Bed 2's pump by hand after the port 17 pull
VAR doyle_said_found = false
VAR heard_bay_b = false // NPC-local, saved: the full Bay B line was spoken (ward_tour or stakes); timeline's short form needs it
VAR doyle_good_news_heard = false // NPC-local, saved: the offline-keys beat was heard (the hub option had no retire VAR)

// ===========================================
// ENTRY
// ===========================================

=== start ===
-> strike_gate

=== strike_gate ===
{bed2_crisis_live and not ghost_clinical_cut:
    Sister Doyle: Leave the lights. Mrs Hargreaves is dropping and I can't see why.
    #exit_conversation
    -> DONE
}
{bed2_crisis_live and ghost_clinical_cut:
    Sister Doyle: Not now. Mrs Hargreaves is dropping and I can't see why.
    #exit_conversation
    -> DONE
}
{bed2_arrested and not bed2_back:
    Sister Doyle: Not now. We're working on her.
    #exit_conversation
    -> DONE
}
-> start_main

=== start_main ===
{(patient_bed2_deceased and not doyle_said_died) or (bed2_saved_at_bed and not doyle_said_saved) or (bed2_back and not patient_bed2_deceased and not doyle_said_back):
    {not spoke_about_patients:
        ~ spoke_about_patients = true
        ~ doyle_late_first = true
        ~ doyle_met_late = true
    }
    ~ hub_quiet = false
    -> hub
}
{cover_burned and not cover_restored and not gave_lanyard and spoke_about_patients:
    -> burned_entry
}
{spoke_about_patients:
    -> returning
}
-> first_meeting

=== first_meeting ===
{bed2_crisis_live or (bed2_arrested and not bed2_back):
    -> strike_gate
}
{(patient_bed2_deceased and not doyle_said_died) or (bed2_saved_at_bed and not doyle_said_saved) or (bed2_back and not patient_bed2_deceased and not doyle_said_back):
    -> start_main
}
Narrator: Six beds. A nurse working the far end with a clipboard, and Sister Doyle planted at bed two, eyes on the machine that is breathing for a woman.

Sister Doyle: Are you meant to be on my ward? #delivery: brisk, attention on the patient

Sister Doyle: I've had four people through here tonight who weren't, and every one of them wanted to tell me about the computers.

* [Security consultant. I'm here to get your monitoring back.]
    Sister Doyle: Right. The computers.
    -> stakes

* [What am I looking at? Talk me through the ward.]
    Narrator: Sister Doyle looks round for the first time.
    ~ showed_empathy = true
    ~ influence += 2
    # influence_increased
    Sister Doyle: Two minutes. And I'm not leaving this bed while I do it.
    -> ward_tour

* [No. Tell me to go and I'll go.]
    ~ showed_empathy = true
    ~ influence += 2
    # influence_increased
    Sister Doyle: ...No. Stay.
    Sister Doyle: You're the first one tonight who's asked instead of announcing.
    -> stakes

// ===========================================
// THE WARD TOUR
// ===========================================

=== ward_tour ===
~ spoke_about_patients = true
#complete_task:talk_to_ward_nurse

Narrator: She nods down the row as she talks. She doesn't lower her voice. These are her patients, and they can hear.

Sister Doyle: Bed four. Mr Pryce, sixty-seven, ventilated. The machine has its own power. It's the monitoring that's gone dark.

Sister Doyle: Bed two. Mrs Hargreaves, on ECMO. That's her heart and her lungs, both, in a box beside the bed.

Sister Doyle: If that alarms and nobody's stood next to it, she has about four minutes.

Sister Doyle: Bed five's Ms Chen. Seventy-one, post-op, and she's been doing my obs for me with her eyes.

Sister Doyle: Six beds in this bay. Two more bays down the corridor.

// R4 m5: names Bay B on the first ward visit so the later Bay B death is not news from nowhere. No pointer.
~ heard_bay_b = true
Sister Doyle: Two in Bay B were critical before any of this.

* [Four minutes. And no alarm.]
    ~ showed_empathy = true
    ~ influence += 2
    # influence_increased
    Sister Doyle: So I stand here. That's the whole plan. I watch this bed with my own eyes, and Priya runs everybody else on paper.
    Sister Doyle: Twenty years of training, and tonight I'm an alarm.
    -> hub_intro

* [What are you most frightened of?]
    ~ showed_empathy = true
    ~ influence += 3
    # influence_increased
    -> the_fear

* [Understood. I'll be quick.]
    Sister Doyle: Aye. Do.
    -> hub_intro

=== the_fear ===
~ showed_empathy = true

Sister Doyle: The small thing. Always the small one.

Sister Doyle: A drift across three readings. The screen would have flagged it orange at ten past. Priya will see it at half past, when she gets back round.

Sister Doyle: Twenty minutes. That's the whole difference between the machine watching and us watching.

Sister Doyle: I've been good at this for twenty years. I'm not good enough to be six machines.

* [Then let's give you your machines back.]
    ~ influence += 2
    # influence_increased
    Sister Doyle: Go on, then. #delivery: distracted, eyes already back on bed two
    -> hub_intro

* [Nobody could be. Nobody should have to be.]
    ~ influence += 3
    # influence_increased
    Sister Doyle: Tell me that at half past, when I'm the one holding the chart.
    -> hub_intro

// ===========================================
// STAKES (the colder route)
// ===========================================

=== stakes ===
~ spoke_about_patients = true
#complete_task:talk_to_ward_nurse

Sister Doyle: Ventilators, ECMO, dialysis, all fed into a monitoring system that died at quarter to three.

Sister Doyle: The machines still run. Nobody's watching them.

Sister Doyle: Two of us, manual obs every fifteen minutes, and a biro.

~ heard_bay_b = true
Sister Doyle: Two in Bay B were critical before any of this.

-> hub_intro

=== hub_intro ===
~ hub_quiet = true
-> hub

// ===========================================
// HUB
// ===========================================

=== hub ===
{bed2_crisis_live or (bed2_arrested and not bed2_back):
    -> strike_gate
}
{
- not hub_quiet and patient_bed2_deceased and not doyle_said_died:
    ~ doyle_said_died = true
    {doyle_late_first:
        ~ doyle_late_first = false
        Sister Doyle: Mrs Hargreaves is gone. Don't say anything. Just finish it. #complete_task:talk_to_ward_nurse
    - else:
        Sister Doyle: Mrs Hargreaves is gone. Don't say anything. Just finish it.
    }
    ~ hub_quiet = true
- not hub_quiet and bed2_saved_at_bed and not doyle_said_saved:
    ~ doyle_said_saved = true
    {doyle_late_first:
        ~ doyle_late_first = false
        Sister Doyle: You caught that pump before I did. #complete_task:talk_to_ward_nurse
    - else:
        Sister Doyle: You caught that pump before I did.
    }
    ~ hub_quiet = true
- not hub_quiet and bed2_back and not patient_bed2_deceased and not doyle_said_back:
    ~ doyle_said_back = true
    {doyle_late_first:
        ~ doyle_late_first = false
        {bed2_failing:
            Sister Doyle: We got her back. She's not holding her pressure. #complete_task:talk_to_ward_nurse
        - else:
            Sister Doyle: Her new pump's off the network. I'm not leaving her side tonight. #complete_task:talk_to_ward_nurse
        }
    - else:
        {bed2_failing:
            Sister Doyle: We got her back. She's not holding her pressure.
        - else:
            Sister Doyle: Her new pump's off the network. I'm not leaving her side tonight.
        }
    }
    ~ hub_quiet = true
- not hub_quiet and bed2_found_by_doyle and not doyle_said_found:
    ~ doyle_said_found = true
    {doyle_late_first:
        ~ doyle_late_first = false
        Sister Doyle: We found her pump by hand. I'd have lost her by the next round. #complete_task:talk_to_ward_nurse
    - else:
        Sister Doyle: We found her pump by hand. I'd have lost her by the next round.
    }
    ~ hub_quiet = true
}
{hub_quiet:
    ~ hub_quiet = false
- else:
    {cover_burned and not cover_restored and not gave_lanyard and not burned_entry:
        -> burned_entry
    }
    Sister Doyle: {offline_keys_recovered and not doyle_good_news_heard and not ransom_decision_made and not patient_bed2_deceased: Tell me you've something.|{&Still here, then.|What is it?|Quick, then.}}
}
+ {not spoke_about_manual and not ward_recovering and not patient_bed2_deceased} [How are you managing without the systems?]
    -> manual_work

+ {not spoke_about_timeline and not ransom_decision_made} [How long can you keep this up? And where's the emergency store?]
    -> timeline

+ {doyle_met_late and not showed_empathy} [What worries you most now?]
    -> the_fear

+ {cover_burned and not cover_restored and not gave_lanyard and not reached_security_office} [Security think I was never booked in. I need a way back up that corridor.]
    -> the_lanyard

+ {offline_keys_recovered and not ransom_decision_made and not patient_bed2_deceased and not doyle_good_news_heard} [I've got the offline keys. There's a way to restore without paying.]
    -> good_news

+ [I'll let you work.]
    Sister Doyle: {influence >= 4: Go on. And thank you for looking at them properly.|Aye.}
    ~ hub_quiet = true
    #exit_conversation
    -> hub

=== manual_work ===
~ spoke_about_manual = true

Sister Doyle: Cuff, probe, thermometer, biro. Every bed, every round.

Sister Doyle: Drug rounds off the midnight printout. The printers went with everything else.

Sister Doyle: If a doctor changes a dose tonight, it changes on my bit of paper and nowhere else. God help whoever's on at seven.

Sister Doyle: We're managing.

+ [You shouldn't have to be doing this at all.]
    ~ influence += 2
    # influence_increased
    Sister Doyle: No. But there's a woman in bed two, so.
    ~ hub_quiet = true
    -> hub

+ [Understood. Every hour I save you is a real hour.]
    ~ influence += 1
    # influence_increased
    Sister Doyle: It is. Go and save me some.
    ~ hub_quiet = true
    -> hub

// ===========================================
// TIMELINE + THE SAFE CODE
// ===========================================

=== timeline ===
~ spoke_about_timeline = true

{heard_bay_b:
    Sister Doyle: Fuel's good till this afternoon. That's not what worries me. Every hour on paper obs I'm guessing, and those two in Bay B get worse with every one.
- else:
    Sister Doyle: Fuel's good till this afternoon. That's not what worries me. Every hour on paper obs I'm guessing, and Bay B has two who were critical before any of this started.
}

Sister Doyle: The longer this runs, the worse those hours get, whatever anybody decides in a boardroom.

Sister Doyle: The registrar worked out a risk per hour. Came and told me it at three, like it was helpful.

Sister Doyle: I asked him not to say it again on my ward.

Sister Doyle: IT keep a safe in the emergency store, far end of this ward, east. Gary said whatever's in it is the way back.

{showed_empathy:
    #complete_task:gather_pin_clues
    Sister Doyle: It takes a PIN. The code's the year this place was founded. It's on the plaque in the lobby.
    Sister Doyle: Twenty years and nobody's changed it. If knowing that gets those monitors back a minute sooner, I don't care who I'm not supposed to tell.
- else:
    Sister Doyle: It takes a PIN. The code's on Estates' snag list in the handover room. Go and read it. I've got patients.
}

+ [I'll be as fast as I can.]
    Sister Doyle: Fast and right.
    ~ hub_quiet = true
    -> hub

+ {showed_empathy} [Thank you, Sister.]
    ~ influence += 2
    # influence_increased
    Sister Doyle: Go on.
    ~ hub_quiet = true
    -> hub

// ===========================================
// THE LANYARD -- cover-burn recovery, empathy-gated
// (Redundant with Gary's contractor pass, Bernie vouching, and Val's
//  own judgement -- so this is a reward, never a requirement.)
// ===========================================

=== the_lanyard ===
{showed_empathy:
    -> lanyard_given
- else:
    -> lanyard_refused
}

// Pass 4: the lanyard is what the player shows Val; it no longer restores cover by itself.
=== lanyard_given ===
~ gave_lanyard = true
#give_item:id_badge:bank_staff_lanyard
#set_global:staff_lanyard_obtained:true
#set_global:lanyard_issued:true

Narrator: She doesn't take her eyes off the machine.

Sister Doyle: Priya. Ward office, second drawer, the green ribbons. Bring one.

Narrator: Nurse Raval fetches it without breaking her round. Sister Doyle holds it out to you one-handed, still watching bed two.

Sister Doyle: Agency staff. We get four a week, and half of them never hand them back, so nobody counts them.

Sister Doyle: It's not your name or your face, and I've just earned myself about three disciplinaries.

Sister Doyle: But you looked at Mrs Hargreaves like she was a person. I've decided that's my evidence base.

* [I won't waste it.]
    ~ influence += 3
    # influence_increased
    Sister Doyle: You'd better not. Go.
    ~ hub_quiet = true
    #exit_conversation
    -> hub

* [Why risk your job on me?]
    Sister Doyle: Everybody upstairs is having a meeting about it. You're the only one running.
    Sister Doyle: Now go, before I think about it properly.
    ~ hub_quiet = true
    #exit_conversation
    -> hub

=== lanyard_refused ===
Sister Doyle: You want a hospital identity from me, when security say you don't exist. #delivery: flat, attention elsewhere

Sister Doyle: I've six critical beds and no monitoring. I can't also be the one who decides who you are.

Sister Doyle: Try IT. Up the link, along the main corridor, then through the handover room.

Sister Doyle: Gary's in there. He'd rather be sacked for helping than for nothing.

~ hub_quiet = true
#exit_conversation
-> hub

// ===========================================
// PAYOFF
// ===========================================

=== good_news ===
~ doyle_good_news_heard = true
Narrator: She stops.

Sister Doyle: Say that again.

+ [The offline keys. I can bring your monitoring back without the ransom.]
    Narrator: She closes her eyes for a second.
    ~ influence += 3
    # influence_increased
    Sister Doyle: Right.
    Sister Doyle: Right. Well. Go and do the rest of it, then.
    ~ hub_quiet = true
    #exit_conversation
    -> hub

// ===========================================
// RETURNS
// ===========================================

=== returning ===
{offline_keys_recovered and not ransom_decision_made and not patient_bed2_deceased and not doyle_good_news_heard:
    Sister Doyle: Tell me you've something.
- else:
    Sister Doyle: Still here, then.
}
~ hub_quiet = true
-> hub

=== burned_entry ===
Sister Doyle: A man's been round asking if anybody let an unbadged stranger onto my ward.

Sister Doyle: I said I'd seen nobody. That's a lie, and I don't tell them for fun.

~ hub_quiet = true
-> hub
