// ===========================================
// ACT 2/3 PHONE NPC: Ghost (Ransomware Incorporated)
// Mission 2: Ransomed Trust
// Break Escape - Antagonist, True Believer, Ideological Counter
// ===========================================

// Variables for tracking interactions
VAR ghost_contacted_player = false
VAR ghost_estates_opener_done = false // local: the estates opener has played (visit counts are lost on reload)
VAR player_confronted_ghost = false

// Variables synced from globalVars by engine at call-open
VAR ransom_decision_made = false
VAR paid_ransom = false
// Pass 4: the offer is made at the console BEFORE the restore choice, and accepting
// it puts a "Ghost's keys" source on the console (requiresGlobal ghost_deal_accepted).
VAR ghost_offer_made = false
// Run 5: set when the call opens; ghost_offer_made now waits until the terms have been heard,
// so closing the call early re-offers on the next console touch (a twin mapping keys off this).
VAR ghost_offer_started = false
VAR ghost_deal_accepted = false
VAR ghost_deal_refused = false
VAR ghost_keys_used = false
VAR ghost_deal_broken = false // Synced scenario global: the player took the deal, then kept the bundle in
VAR ward_recovering = false
// Playtest loop round 1 (A7): the flag scenes are barks now; these let a player who
// missed the bark still hear them from the device.
VAR flag_proftpd_submitted = false
VAR flag_database_submitted = false
// S5: Ghost's keys line in `start` (first contact after the player already has the escrow keys).
VAR offline_keys_recovered = false
// M1: set when the keys text was already sent (it no longer waits for first contact), so `start`
// does not say the same thing again to a player who picks the device up late.
VAR ghost_keys_text_sent = false
// S5: set when each flag scene has played, so the stale bark is dropped (skipIfGlobal).
VAR ghost_proftpd_scene_seen = false
VAR ghost_backup_scene_seen = false
// S5: read by ransom_refused_response. They stay false until the Ward 3 strike slices set them.
VAR bed2_arrest_known_at_decision = false
VAR bed2_warning_seen = false
// Impl review R1 finding 3: synced scenario global; Ghost speaks in the past tense only once she has died.
VAR patient_bed2_deceased = false
// S7a: set when the player pulled port 17 (the strike's source cut).
VAR ghost_clinical_cut = false
// Synced from the scenario global of the same name: true once Ghost's strike on Ward 3 has started.
VAR bed2_pump_hijacked = false
// Synced: true while the strike's three minutes are running (R2-B-m2).
VAR bed2_crisis_live = false

// External variables (set by game)
EXTERNAL player_name()

// ===========================================
// INITIAL CONTACT (Mid-Mission)
// ===========================================

=== start ===

// R3 fix: while the strike runs the call is that one line, on a first call, a return call or after a decision.
{bed2_crisis_live:
    -> strike_call
}

{ghost_contacted_player:
    -> return_contact
}

{ransom_decision_made:
    -> post_decision_contact
}

> DEVICE ACTIVE
> NETWORK BRIDGE: ST. CATHERINE'S LAN -- [REDACTED]
> CONTACT: GHOST

#speaker:ghost

{ghost_proftpd_scene_seen or ghost_backup_scene_seen or flag_proftpd_submitted:
    You found it at last. I've been sending you messages for a while.
- else:
    You found it.
}

-> ghost_intro_lines ->
-> intro_choices

// The first contact, as a tunnel: the same lines run from the device call (start) and from the
// ProFTPD text when the player has not yet been contacted (on_proftpd_exploited).
=== ghost_intro_lines ===
You call yourself a security consultant, but I know SAFETYNET, and I've been watching since you arrived.

{flag_proftpd_submitted: Took you longer than I'd allowed for.}

I put a box on this network six weeks ago, during a fire drill. It's been listening ever since.

Through the budget meetings. Through the board saying no. Through a man in IT sending his seventh email.

~ ghost_contacted_player = true
#set_global:ghost_contacted_player:true
That drill ran on a security override. Somebody signed for it.
Whoever signed for it is no use to me now.
{offline_keys_recovered and not ghost_keys_text_sent:
    You've already been in the ward store. Eight hours to the wards with those keys.
    I can do it in thirty minutes.
}
->->

=== intro_choices ===
* [Somebody let you in.]
    Somebody agreed with me. That's not the same thing, and I'd thank you to keep the distinction. #delivery: unhurried
    -> ghost_introduction

* {not patient_bed2_deceased} [There's a woman on ECMO on Ward 3. She could die tonight.]
    -> player_threatens

* [Say nothing. Let them fill the silence.]
    You: ...
    Most people shout. You're going to be tiresome, I can tell.
    Very well. I'll do both parts.
    -> ghost_introduction

* [I've heard enough of this.]
    Of course. You know where I am -- I'm the one part of this hospital that's still up.
    #exit_conversation
    -> DONE

=== ghost_introduction ===
{ransom_decision_made:
    -> post_decision_contact
}
#speaker:ghost

St. Catherine's was warned seven times in writing and did nothing. That makes them the example every other board reads about.

* [That doesn't justify encrypting patient records. People could die.]
    -> ghost_justification

* [So this hospital is your advert.]
    -> ghost_philosophy

=== player_threatens ===
{ransom_decision_made:
    -> post_decision_contact
}
#speaker:ghost

She was on that machine last night as well. And the night before. Nobody sent for you then.

{bed2_pump_hijacked:
    I reached her pump tonight from two hundred miles away.
- else:
    I haven't touched her yet. I'm two hundred miles away.
}

I switched off the screen that let this hospital pretend it was watching her.

+ [You've worked out how many of them die. Haven't you.]
    -> ghost_confirms_calculations

+ [That's a very long way of saying you're using her.]
    -> ghost_philosophy

+ [I've heard enough of this.]
    Of course. You know where I am -- I'm the one part of this hospital that's still up.
    #exit_conversation
    -> DONE

=== ghost_confirms_calculations ===
#speaker:ghost

But yes. I sat down and I worked out what this would cost, in people, before I did it.

The interesting part isn't that I did.

It's that on Tuesday this board deferred an eighty-five thousand pound backup server for a three point two million pound scanner.

None of them worked out what THAT would cost in people.

I showed my working. They didn't.

+ [Showing your working doesn't make it not murder.]
    No. It's murder with the board's own paperwork attached, and that's what the other boards will read.
    -> ghost_philosophy

+ [What do you actually want?]
    -> ransom_demand

=== ghost_justification ===
#speaker:ghost

Justify. That's a word for people who think this is an argument they can win on the phone.

I'm not justifying anything. I'm invoicing.

-> ghost_philosophy

=== ghost_philosophy ===
#speaker:ghost

I surveyed two hundred and fourteen hospitals. A hundred and forty-seven are carrying something critical and unpatched.

After tonight every one of them knows what arguing with me costs.

+ [Nobody elected you to decide which wards find out the hard way.]
    Nobody elected the board either. They were appointed, and they decided, and the ward found out the hard way regardless.
    -> ransom_demand

+ [You've decided all this on your own. Nobody asked you.]
    That's the first thing you've said that was beneath you. #delivery: cooler now
    Go and read what I've left on that server. Then say it again, if you still want to.
    -> ransom_demand

// ===========================================
// RANSOM DEMAND
// ===========================================

=== ransom_demand ===
{ransom_decision_made:
    -> post_decision_contact
}
#speaker:ghost

A hundred and fifty thousand pounds, in Bitcoin, to the address on their own screens. They'll have their keys inside the hour.

Less than five per cent of what they found for the scanner.

They'll find it down the back of a sofa, and still tell the inquiry it was an impossible position.

{
- ghost_clinical_cut and bed2_pump_hijacked:
    Or they don't pay, and these wards run on paper for eight more hours. You know what I did to one patient tonight.
- bed2_pump_hijacked:
    Or they don't pay, and I go on. One pump, one patient at a time, until somebody in that boardroom changes their mind.
- else:
    Or they don't pay, and I start on the wards. One pump, one patient at a time, until somebody in that boardroom changes their mind.
}

Either way this one is public. Every other hospital on my list reads about it, and pays the day my note arrives.

+ [We don't fund people like you. I'll get the keys myself.]
    -> ghost_warns_consequences

+ [You've left a payment trail. We'll follow it home.]
    -> ghost_laughs_at_threat

+ [I've heard enough of this.]
    Of course. You know where I am -- I'm the one part of this hospital that's still up.
    #exit_conversation
    -> DONE

=== ghost_warns_consequences ===
#speaker:ghost

Then you'll be eight hours at it. The wards won't wait that long.

When it's over, somebody will ask why you didn't simply pay. You'll have a very good answer, and it will be a policy answer.

Practise saying it to a relative. It sounds different out loud.

#exit_conversation
-> DONE

=== ghost_laughs_at_threat ===
#speaker:ghost

You will, actually. The chain is public -- that's rather the point of it, and I've never understood colleagues who pretend otherwise.

You'll follow it to a swap service in a country that ignores your letters.

There it stops being Bitcoin and becomes something with no ledger you can read.

After that, a gap, and a forensics report that says "consistent with" a great many things.

#exit_conversation
-> DONE

// ===========================================
// RETURN CONTACT (After Decision)
// ===========================================

=== return_contact ===
#speaker:ghost

[ENCRYPTED CHANNEL - GHOST]

{ransom_decision_made:
    -> post_decision_contact
- else:
    -> mid_mission_contact
}

=== mid_mission_contact ===
#speaker:ghost

Still at it. Good -- I'd have thought less of you if you'd gone home.

{bed2_crisis_live:
    -> strike_call
}

{not ghost_estates_opener_done:
    I've been reading their estates paperwork while you work. There's a five-year plan in there that had this server decommissioned in 2019.
    ~ ghost_estates_opener_done = true
}

+ {not ransom_decision_made and not ransom_demand} [What do you actually want?]
    -> ransom_demand

+ [You want me talking to you. It slows me down.]
    It does, rather. Although you're the one who keeps picking the phone up.
    -> end_contact

+ [You'll be in a cell before your plans get revised.]
    Very possibly. They'll have paid long before.
    -> end_contact

+ {flag_proftpd_submitted and not on_proftpd_exploited} [You messaged me. About the exploit.]
    -> on_proftpd_exploited

+ {flag_database_submitted and not on_backup_located} [My kit dropped out. That was you.]
    -> on_backup_located

+ [I'm not doing this. Not tonight.]
    -> end_contact

+ {ghost_offer_made and not ghost_deal_accepted and not ghost_deal_refused and not ransom_decision_made} [Your offer. The keys for the evidence. I'll take it.]
    -> act3_accept

// F4: fires when the player picks up the ENTROPY keypad oracle. Ghost is unbothered and
// interested, per the Phase 1 pass that stripped the nagging -- the register is a
// colleague reading a good result, not a threat.
=== on_cracker_taken ===
#speaker:ghost

You've found the case behind the rack.

I'd assumed that would go in a skip with everything else they never inventory.

+ [Your contact left it. They never got to use it.]
    So they didn't.
    That's the first thing you've told me tonight that I didn't already know. #delivery: something shifts
    -> cracker_out

+ [It's a nice piece of kit. I'll be keeping it.]
    Keep it. It was never meant for you.
    -> cracker_out

+ [You sent someone into a hospital to empty a safe.]
    I sent someone to make sure the board had no way out but paying me.
    -> cracker_out

=== cracker_out ===
It changes nothing.

#exit_conversation
-> END

=== post_decision_contact ===
#speaker:ghost

{paid_ransom:
    -> ransom_paid_response
}
{ghost_keys_used:
    -> ghost_keys_response
}
-> ransom_refused_response

=== ghost_keys_response ===
#speaker:ghost

{ghost_deal_broken:
    I'll be in this network a good while after your people think they've swept it.
    -> ghost_final_statement
}

You took them. Good. The wards are coming up and nobody paid me a penny for it.

Now we find out what your word is worth. The relay in the boardroom is still on.

And you know what the keys cost. I can get back in.

+ [I'll keep my word.]
    Then I'll be reading.
    -> ghost_final_statement

+ [You'll find out when everyone else does.]
    Then I'll read it when they do.
    -> ghost_final_statement

=== ransom_paid_response ===
#speaker:ghost

Paid. The keys are already on their way. Their monitors will be back within the half hour.
{ghost_deal_refused:
    You said no. Then you paid.
}
{ghost_deal_accepted:
    You said yes to my keys, then paid me anyway. Keep your evidence. Everyone will remember the payment instead.
}

I publish the payment myself this time. By morning every board on my list will have seen it. That's the part I came for.

+ [Paying costs a life tonight. Say that part.]
    I know. I costed it before I started, and I'm not going to perform being sorry for you. #delivery: no change in tone
    -> ghost_final_statement

+ [You've just taught every other board that paying works.]
    Yes. That was the point. You're the first person tonight to say it back to me. #delivery: the first real interest all night
    -> ghost_final_statement

=== ransom_refused_response ===
#speaker:ghost

{ward_recovering:
    Four hours is still four hours on paper for Bay B.
- else:
    You're doing it on their offline keys. I'll be watching the wards.
}
{ghost_deal_accepted and ward_recovering:
    You said yes to my keys, then took my drive out of the lockbox instead. There's no deal.
- else:
    {ghost_deal_accepted:
        You said yes to my keys and used your own. There's no deal, and I owe you nothing.
    }
}
{bed2_arrest_known_at_decision and bed2_warning_seen and not ward_recovering:
    {patient_bed2_deceased:
        It cost Mrs Hargreaves her life.
    - else:
        It will cost Mrs Hargreaves her life.
    }
}

It costs them a night they'll answer questions about for two years. It costs me a fee.

+ [You encrypted a hospital. Don't hand me the bill for it.]
    -> ghost_rejects_responsibility

+ [You got nothing. Not a penny of it.]
    -> ghost_acknowledges_loss

=== ghost_rejects_responsibility ===
#speaker:ghost

I'm not handing you a bill. I've never said I didn't do it.

What I won't do is carry it alone. Seven people voted it down in writing, and the papers will name every one.

-> ghost_final_statement

=== ghost_acknowledges_loss ===
#speaker:ghost

Not a penny. You're right, and I'd rather you'd paid, and I'd be lying if I said the difference was nothing.

The story still runs. A hospital that refused, and what refusing cost it. The next board reads that and pays.

That does me nearly as much good as the money would have.

-> ghost_final_statement

// ===========================================
// FINAL STATEMENT (Unrepentant)
// ===========================================

=== ghost_final_statement ===
#speaker:ghost

{ghost_clinical_cut:
    You cut me out of the ward devices. Nobody has done that before.
}
One last thing. You won't find me, and there are a hundred and forty-six hospitals left on my list.

+ [You're a fanatic with a spreadsheet. That's all this is.]
    I've looked at the results for fourteen months. They pay.
    -> ghost_disconnects

+ [You're not the last of these I'll take apart.]
    No. I should think not.
    There are others like me, and none of them will ring you first. #delivery: almost warm
    -> ghost_disconnects

=== ghost_disconnects ===
#speaker:ghost

Go and see to your ward.

> CHANNEL TERMINATED

#exit_conversation
-> DONE

// ===========================================
// END CONTACT
// ===========================================

=== strike_call ===
#speaker:ghost

You've less than three minutes and you rang me. Ward 3.
-> end_contact

=== end_contact ===
#speaker:ghost

Off you go.

> CONTACT CLOSED

#exit_conversation
-> DONE

// ===========================================
// ACT 1: GHOST DETECTS THEIR BACKDOOR BEING USED
// Trigger: task_completed:submit_proftpd_flag
// ===========================================

=== on_proftpd_exploited ===
#speaker:ghost

> EXPLOIT SIGNATURE DETECTED
> PROFTPD 1.3.3c BACKDOOR -- ST. CATHERINE'S BACKUP SERVER
~ ghost_proftpd_scene_seen = true
#set_global:ghost_proftpd_scene_seen:true

You came in the way I did. That backdoor has been there since 2010.

{not ghost_contacted_player:
    -> ghost_intro_lines ->
    -> intro_choices
}

Tonight it has watched you. Every terminal, every room.

Gary Whitlock. Dr. Kim. The ward nurse with the paper charts.

+ [What do you want from me?]
    Nothing. You're not who this is addressed to.
    -> act1_end

+ [Get off this network. This is a hospital.]
    It is. Six beds in the first bay. One of them a woman on ECMO. Paper charts on the ends of all of them.
    I know. I read the ward returns before I did any of this. Carry on.
    -> act1_end

=== act1_end ===
#speaker:ghost

> CONTACT SUSPENDED

#exit_conversation
-> DONE

// ===========================================
// ACT 2: GHOST DEMONSTRATES NETWORK CONTROL
// Trigger: task_completed:submit_database_flag
// ===========================================

=== on_backup_located ===
#speaker:ghost

> NETWORK ACCESS: 4 SECONDS
> CAPABILITY DEMONSTRATION
~ ghost_backup_scene_seen = true
#set_global:ghost_backup_scene_seen:true

Four seconds. Your handler didn't notice.

We can do that for four minutes. Four hours.

+ [Was that meant to frighten me?]
    No. If I'd wanted you frightened I'd have done it an hour ago, when it would have cost you something.
    I wanted you accurate about where you're standing.
    -> act2_reveal

+ [What is it you actually want out of this?]
    Every other hospital on my list watching this one, and paying the day my note arrives.
    The hundred and fifty thousand pays for the next one. It isn't the point of this one.
    -> act2_reveal

=== act2_reveal ===
#speaker:ghost

Thirty-one hospitals before this one. Every one of them paid, and told nobody.

So this board had never heard of me, and thinks it can argue. This one goes in the papers.

One more thing.

// Playtest loop round 1 (B4): the debrief only says "Ghost told you" if this was heard.
#set_global:ghost_affiliate_heard:true
Someone on the staff here is on my side, and they know who you are.

> CONTACT SUSPENDED

#exit_conversation
-> DONE

// ===========================================
// ACT 3: THE OFFER
// Trigger: task_completed:initiate_backup_recovery
// ===========================================

=== on_recovery_console ===
#speaker:ghost
~ ghost_offer_started = true

#set_global:ghost_offer_started:true
Before you touch that console. Look up.

Narrator: The terminal text goes dark. A video window opens in its place. A hooded figure, backlit, the face held in deliberate shadow.

{ghost_contacted_player or ghost_proftpd_scene_seen or ghost_backup_scene_seen:
    You've had my voice all night. For this, you can look at me.
- else:
    For this, you can look at me.
}

Don't waste the effort on the hood. No name tonight, no face.

Now. You're standing at the recovery console.

I'm going to make you an offer. Once. Listen carefully.

The decryption keys, all of them, free. No payment, no ransom, no ENTROPY funding.

Clean recovery. One hour. Their monitors are back this morning, and not this afternoon.

+ [Nothing from you is free. Name it.]
    No. Nothing is. I'd be insulted if you'd taken it at face value.
    -> ghost_states_terms

+ [Go on, then. I'm listening.]
    Good.
    -> ghost_states_terms

=== ghost_states_terms ===
#speaker:ghost

The board liability email in the boardroom. The budget documents. Gary's six months of ignored warnings. All of it.

Send them. Unredacted. From the comms relay in the boardroom.

From me it's a criminal's smear. From their own relay, under your name, it's evidence.

It goes to forty-three other trusts and the press. Permanent.

I'll waive the fee, because the story is worth more. Once it's published, every board on my list pays the day my note arrives.

Fourteen months I've been doing this. I knew what the downtime would cost in people before I wrote a line.

Put this in daylight and boards stop gambling with me. They pay, and nobody on their wards dies waiting.

The keys are mine, so I keep a way back into your network. I'd rather you heard that from me.
// Run 5: the offer counts as made only once its price has been heard, the way-back-in cost included.
~ ghost_offer_made = true
#set_global:ghost_offer_made:true

+ [I accept. I'll send the evidence. Give me the keys.]
    -> act3_accept

+ [No deal. We don't negotiate with ENTROPY.]
    Noted.
    -> act3_deal_refused

+ [I need time to think.]
    Take it. I've waited fourteen months.
    -> act3_dismissed

=== act3_accept ===
#speaker:ghost
~ ghost_deal_accepted = true
#set_global:ghost_deal_accepted:true
Keys transmitted. They're on your console now, next to everything else it's offering you.
Boardroom. Comms relay. Don't forget what you agreed to.
-> act3_deal_accepted

=== act3_deal_accepted ===
#speaker:ghost

We'll be watching.

Narrator: The screen cuts to black. One line of text stays lit: Connection held open.

#exit_conversation
-> DONE

=== act3_deal_refused ===
#speaker:ghost
~ ghost_deal_refused = true
#set_global:ghost_deal_refused:true

Then you'll pay me, or you'll do it slowly. Either way the ward waits.

The recovery console is still there. Go back to it and choose.

Narrator: The screen cuts to black.

#exit_conversation
-> DONE

// Second and last ask: the next time the player uses the console after "I need time
// to think" (scenario: object_interacted, once only).
=== on_console_again ===
#speaker:ghost
{ghost_deal_accepted or ghost_deal_refused or ransom_decision_made:
    #exit_conversation
    -> DONE
}
Back at the console. So you've decided.

+ [I'll take your keys, and the evidence goes public.]
    -> act3_accept

+ [No. I'm doing this without you.]
    Noted.
    -> act3_deal_refused

// Playtest loop round 1 (R11): undecided leaves the offer open; the device can still
// accept it from mid_mission_contact until a restore is chosen.
+ [I still don't know.]
    Then it stays open until you choose a restore. This device reaches me if you change your mind.
    Narrator: The screen cuts to black.
    #exit_conversation
    -> DONE

=== act3_dismissed ===
#speaker:ghost

The offer stands until you touch that console again. I'm not running a sale.

The evidence isn't going anywhere. It can wait a few more minutes.

Narrator: The screen cuts to black.

#exit_conversation
-> DONE
