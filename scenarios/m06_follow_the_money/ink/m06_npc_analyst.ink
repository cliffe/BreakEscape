// ===========================================
// Mission 6: NPC - Blockchain Analyst
// Technical expert, innocent employee
//
// PASS 4 (design, fix 1): Priya teaches the follow-the-money method (amount
// and timing correlation across the mixer) in mixer_matching, a sticky hub
// option so it can be asked again. Her write-up no longer names the fund.
// ===========================================

VAR topic_forensics = false
VAR topic_patterns = false
VAR topic_concerns = false
VAR first_meeting = true
VAR analyst_spoken = false // Synced scenario global (scenario design R1, m12): set when her first chat closes
// Final round (m03 pattern): set by every exit, so the resting knot's re-entry
// line shows on a reopen and never in the same batch as a goodbye.
VAR hub_quiet = false
// Dialogue C1 (D6-5): the latest thing about Irina Priya has reacted to (1 detained, 2 knocked down)
VAR irina_news = 0

// External variables
VAR player_name = "Agent 0x00"
// Dialogue C1 (D6-5): synced; Priya is next door to the trading floor
VAR irina_arrested = false
VAR irina_ko = false
// Blind run A (2026-10-16, R3): synced. After Satoshi, the player can keep the
// promise and tell her what she was drawing; the debrief reads analyst_told.
VAR satoshi_confronted = false
VAR analyst_told = false
VAR found_blockchain_evidence = false // Endings check (m06): synced; her write-up was picked up
VAR found_architects_fund = false // MS2 routes: synced; "your graph is how we found it" needs the fund found
// Confirm minors (m06): the untaken sibling of a one-shot sub-menu stays on
// the hub, so a 6-option hub never collapses to "Thanks for your time".
VAR seen_monero_forensics = false
VAR seen_illegal_patterns = false
VAR seen_pattern_meaning = false
VAR seen_source_ident = false

// ===========================================
// INITIAL MEETING
// ===========================================

=== start ===
#speaker:analyst

{first_meeting and not analyst_spoken:
    ~ first_meeting = false

    #speaker:narrator
    Narrator: An analyst is bent over a wall-sized monitor, dragging nodes around a transaction graph and muttering at it.

    // Dialogue C2 (D6-53): a first meeting after Irina's fate is settled.
    {
    - irina_arrested or irina_ko:
        {irina_ko:
            ~ irina_news = 2
        - else:
            ~ irina_news = 1
        }
        Priya Raghavan: If you're here about Irina, I just draw the pictures.
    - else:
        Priya Raghavan: If you're here about the flagged transactions, talk to Irina. #delivery: distracted, half listening

        Priya Raghavan: I just draw the pictures. She decides what they mean.
    }

    + [That's quite a setup. I'm FCA. I'd like to see how you work.]
        Priya Raghavan: Oh. The regulator. Right, yeah.
        -> audit_response

    + [What transactions are you analysing?]
        -> transaction_work

    + {not irina_arrested and not irina_ko} [I'll find Dr Volkova, then.]
        Priya Raghavan: Cheers.
        ~ hub_quiet = true
        #exit_conversation
        -> hub

    + {irina_arrested or irina_ko} [I'll leave you to it.]
        Priya Raghavan: Cheers.
        ~ hub_quiet = true
        #exit_conversation
        -> hub
- else:
    // Dialogue C1 (D6-5): news about Irina comes first (the hub prints it).
    {(irina_ko and irina_news < 2) or (irina_arrested and not irina_ko and irina_news < 1):
        -> hub
    }
    Priya Raghavan: Need something?
    ~ hub_quiet = true
    -> hub
}

=== audit_response ===
#speaker:analyst

Priya Raghavan: Built most of it myself, me. Graphs, wallet clustering, the lot.

Priya Raghavan: It flags anything that looks like laundering or sanctions dodging.

+ [Does it flag much?]
    -> violations_discussion

+ [How do you actually work a case?]
    -> methodology_discussion

+ [Let's leave that.]
    -> hub

=== transaction_work ===
#speaker:analyst

Priya Raghavan: Big money through our mixer. Big round sums, always late in the evening.

+ [That sounds suspicious.]
    Priya Raghavan: Yeah. I've stopped pretending it isn't.
    -> suspicious_patterns

+ [Show me.]
    Priya Raghavan: Here, look. #delivery: eager, showing her working
    -> suspicious_patterns

+ [Not now.]
    -> hub

// ===========================================
// CONVERSATION HUB
// ===========================================

=== hub ===
// Dialogue C1 (D6-5): word of Irina reaches the lab, once per change.
{
- hub_quiet:
    ~ hub_quiet = false
- irina_ko and irina_news < 2:
    ~ irina_news = 2
    Priya Raghavan: Someone said Irina's out cold on the trading floor. Was that to do with my graph?
- irina_arrested and not irina_ko and irina_news < 1:
    ~ irina_news = 1
    Priya Raghavan: Someone said Irina's been detained. Was it the graph? Was it my graph?
- else:
    // m06 friction 5: no cycling filler line between topics; the menu is the prompt.
    ~ hub_quiet = false
}

+ {not topic_forensics} [How does the forensics side of this work?]
    -> forensics_discussion

+ {topic_forensics and not seen_monero_forensics} [Can you trace privacy coins like Monero?]
    -> monero_forensics

+ {topic_forensics and not seen_illegal_patterns} [What patterns indicate illegal activity?]
    -> illegal_patterns

+ {not topic_patterns} [Has anything in the flow looked wrong to you?]
    -> pattern_concerns

+ {topic_patterns and not seen_pattern_meaning} [What do you think it means?]
    -> pattern_interpretation

+ {topic_patterns and not seen_source_ident} [Can you identify the source wallets?]
    -> source_identification

+ {not topic_concerns} [Does any of this worry you?]
    -> personal_concerns

+ [How would you follow money through a mixer?]
    -> mixer_matching

+ {satoshi_confronted and not analyst_told} [I've been in Satoshi's office. You should know what you've been drawing.]
    -> told_what_she_drew

+ [Thanks for your time.]
    #speaker:analyst
    Priya Raghavan: Mm. Ta.
    ~ hub_quiet = true
    #exit_conversation
    -> hub

// ===========================================
// FORENSICS DISCUSSION
// ===========================================

=== forensics_discussion ===
#speaker:analyst
~ topic_forensics = true

Priya Raghavan: Oh, it's brilliant. Every transaction's public. Knowing whose it is, that's the hard bit.

Priya Raghavan: You watch how wallets behave, group the ones that move together, and line up the timings.

+ [Can you trace privacy coins like Monero?]
    -> monero_forensics

+ [What patterns indicate illegal activity?]
    -> illegal_patterns

+ [That's enough on that.]
    -> hub

=== monero_forensics ===
#speaker:analyst
~ seen_monero_forensics = true

Priya Raghavan: Not from outside. Ring signatures, stealth addresses. It's a black box.

Priya Raghavan: But we're the door either side of it, so our own logs can see the middle.

+ [So your logs can see what the chain can't?]
    Priya Raghavan: Every hop of it.
    -> internal_logs_value

+ [Then whoever has your logs has everything.]
    Priya Raghavan: Yeah. Don't put that in your report.
    -> internal_logs_value

+ [Right. Something else.]
    -> hub

=== internal_logs_value ===
#speaker:analyst

Priya Raghavan: With our logs you can unmix anything we've ever processed.

// MS2 routes: once Irina is detained or down, she guards nothing.
{not irina_arrested and not irina_ko:
    Priya Raghavan: Which is why Irina guards them like a dragon. Privacy customers would riot.
}

-> hub

=== illegal_patterns ===
#speaker:analyst
~ seen_illegal_patterns = true

Priya Raghavan: Big mixing with no business reason. Amounts sitting just under the reporting line.

Priya Raghavan: And timing. Unrelated wallets that mix at the same time, same sort of amount? They aren't unrelated.

-> hub

// ===========================================
// VIOLATIONS DISCUSSION
// ===========================================

=== violations_discussion ===
#speaker:analyst

Priya Raghavan: We file suspicious activity reports most weeks.

Priya Raghavan: Privacy mixing gets a certain clientele. Most of it's legal, mind.

-> hub

=== methodology_discussion ===
#speaker:analyst

// MS2 routes: Irina may already be off the floor.
{irina_arrested or irina_ko:
    Priya Raghavan: Anything odd went to Irina. She decided what got reported.
- else:
    Priya Raghavan: Anything odd goes to Irina. She decides what gets reported.
}

-> hub

// ===========================================
// SUSPICIOUS PATTERNS
// ===========================================

=== suspicious_patterns ===
#speaker:analyst
#complete_task:question_the_analyst
#set_variable:analyst_walked_through=true
~ topic_patterns = true

Priya Raghavan: Same habit every time. In, mixed, and gone by midnight.

Priya Raghavan: Three of them have names on. Another twelve million or so since January hasn't.

+ [Where's the money going?]
    -> destination_discussion

+ [Have you reported this?]
    -> reporting_status

+ [That's enough on that.]
    -> hub

=== destination_discussion ===
#speaker:analyst

Priya Raghavan: That's the weird bit. I lose it in the mixer, but different wallets go in and I'd bet one comes out.

Priya Raghavan: Either someone's pooling it, or...

+ [Or what?]
    -> coordinated_funding

+ [Did you flag this to Irina?]
    -> irina_flagging

+ [Leave that for now.]
    -> hub

=== coordinated_funding ===
#speaker:analyst
~ seen_pattern_meaning = true

Priya Raghavan: Or lots of little groups are paying into one big one.

Priya Raghavan: That's the shape you get with organised crime. Or worse.

{not irina_arrested and not irina_ko:
    Priya Raghavan: I hope Irina knows what she's doing with it.
}

-> hub

=== irina_flagging ===
#speaker:analyst

Priya Raghavan: Fortnight ago. She took it off me and did it herself.

Priya Raghavan: Hasn't said what she found. Just "keep watching".

// MS2 routes: "she's been here till all hours" is untrue once Irina is detained or down.
+ {not irina_arrested and not irina_ko} [Does she seem concerned?]
    -> irina_concern

+ [What's your read on it?]
    -> analyst_opinion

+ [Leave that for now.]
    -> hub

=== irina_concern ===
#speaker:analyst

Priya Raghavan: Hard to tell. Irina's always intense.

Priya Raghavan: But she's been here till all hours, re-running my work. Either she's thorough or it's eating her.

-> hub

=== analyst_opinion ===
#speaker:analyst

Priya Raghavan: It looks bad.

Priya Raghavan: Anywhere else, I'd call it a criminal network paying itself.

// MS2 routes: true whether or not Irina and Satoshi are still at their desks.
Priya Raghavan: But Satoshi's always said we're legit, and Irina signed off our compliance. So I tried not to jump to conclusions.

-> hub

=== reporting_status ===
#speaker:analyst

// MS2 routes: no "building a case" once Irina is detained or down.
{
- irina_arrested or irina_ko:
    Priya Raghavan: Flagged to Irina. I never saw it go any further.
- else:
    Priya Raghavan: Flagged to Irina. She hasn't sent anything outside yet.

    Priya Raghavan: So either it's fine or she's building a case. She's cleverer than me, so I trust her. Mostly.
}

-> hub

// ===========================================
// PATTERN CONCERNS
// ===========================================

=== pattern_concerns ===
#speaker:analyst
// Review M1: the "walk you through her graph" conversation the task names.
#complete_task:question_the_analyst
#set_variable:analyst_walked_through=true
~ topic_patterns = true

Priya Raghavan: Look at this. Three wallets with names, plus a load without. #delivery: eager, showing her working

Priya Raghavan: Into our mixer on a schedule, and I'd swear it all lands in the same place.

+ [What do you think it means?]
    -> pattern_interpretation

+ [Can you identify the source wallets?]
    -> source_identification

+ [That's enough on that.]
    -> hub

=== pattern_interpretation ===
#speaker:analyst
~ seen_pattern_meaning = true

Priya Raghavan: Lots of income streams feeding one pot. Could be a business with one accounts team.

Priya Raghavan: Could be a criminal network pooling its money. Depends who owns the wallets.

-> hub

=== source_identification ===
#speaker:analyst
~ seen_source_ident = true

Priya Raghavan: They name themselves! Somebody paid for vanity wallets with ENTROPY in the address.

// MS2 routes: the player may already have picked the write-up up.
{found_blockchain_evidence:
    Priya Raghavan: You've got my write-up already. If I'm wrong, tell me.
- else:
    Priya Raghavan: It's all in my write-up on the desk. Take it. If I'm wrong, I'd rather the regulator told me.
}

Priya Raghavan: Where it lands, the chain can't tell me. Somewhere in our own cold slots.

{not irina_arrested and not irina_ko:
    Priya Raghavan: Irina sees who's behind the addresses. I just see shapes.
}

-> hub

// ===========================================
// MIXER MATCHING (PASS 4 fix 1: the method)
// ===========================================

=== mixer_matching ===
#speaker:analyst
// Round 2 (m7): teaching the method is walking you through her graph.
#complete_task:question_the_analyst

Priya Raghavan: You can't see through Monero. You don't need to. Watch what goes in and what comes out.

Priya Raghavan: The pool takes a cut and holds every coin a minimum time. So money comes out a bit lighter, and never early.

Priya Raghavan: Same amount less the cut, after the hold, that's a match. Same slot three times, that's your wallet.

Priya Raghavan: The cut, the hold and the credits are on the transaction server in the data centre. I'm not allowed in. A regulator might be.

-> hub

// ===========================================
// PERSONAL CONCERNS
// ===========================================

=== personal_concerns ===
#speaker:analyst
~ topic_concerns = true

Priya Raghavan: I love this job. I love privacy tech. I believe in what we're meant to be doing.

+ [But?]
    -> but_response

+ [What's keeping you up?]
    -> worry_response

+ [Let's leave that.]
    -> hub

=== but_response ===
#speaker:analyst

Priya Raghavan: But some of these patterns frighten me. I might be drawing graphs of something awful.

Priya Raghavan: And I kept telling myself it was Irina's call. I'm just the analyst.

Priya Raghavan: That's starting to sound like an excuse.

-> moral_conflict

=== worry_response ===
#speaker:analyst

Priya Raghavan: That we sell privacy and some customers are buying cover.

Priya Raghavan: And they're not idealists.

-> moral_conflict

=== moral_conflict ===
#speaker:analyst

Priya Raghavan: That's why you're here, isn't it? The FCA doesn't turn up at a place our size for nowt.

Priya Raghavan: Someone thinks we're dirty.

+ [I can't talk about that.]
    -> professional_response

+ [You tell me. Is it?]
    -> direct_question

+ [Let's leave that.]
    -> hub

=== professional_response ===
#speaker:analyst

Priya Raghavan: Right. Professional. #delivery: with a bitter laugh

Priya Raghavan: When you're done, tell me whether I've been helping criminals. I'd like to know what I've been drawing.

~ hub_quiet = true

#exit_conversation
-> hub

=== direct_question ===
#speaker:analyst

Narrator: She's quiet for a long moment.

Priya Raghavan: I think some customers would horrify me if I knew the details. I think Irina knew more than she let on.

Priya Raghavan: And I think Satoshi cares more about his ideas than what they cost. So, yeah. Probably.

~ hub_quiet = true

#exit_conversation
-> hub

// ===========================================
// THE PROMISE KEPT (blind run A, R3)
// ===========================================

=== told_what_she_drew ===
#speaker:analyst
~ analyst_told = true

Priya Raghavan: Go on, then.

Narrator: You tell her what the round sums were: ENTROPY's money, washed through the mixer and out to their cells.

Priya Raghavan: The big round sums. Every evening. I drew them as dots and gave them nice colours.

Priya Raghavan: And Irina signed every one off.

// Endings check (m06): the fund can be found on the console without her write-up.
// MS2 routes: and her write-up can be held without the fund ever being found.
+ {found_blockchain_evidence and found_architects_fund} [Your graph is how we found it.]
    Priya Raghavan: Doesn't feel like much, from this side. Ta for telling me yourself, though.
+ [You flagged it. She buried it.]
    Priya Raghavan: I flagged it to the one person paid to bury it. I'll be thinking about that for a while.
-
~ hub_quiet = true
#exit_conversation
-> hub
