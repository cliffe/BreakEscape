// ===========================================
// Mission 6: NPC - Crypto Trader
// Innocent employee, provides context
// ===========================================

VAR topic_volume = false
VAR topic_monero = false
VAR topic_irina = false
VAR first_meeting = true
VAR trader_spoken = false // Synced scenario global (scenario design R1, m12): set when his first chat closes
// Final round (m03 pattern): set by every exit, so the resting knot's re-entry
// line shows on a reopen and never in the same batch as a goodbye.
VAR hub_quiet = false
// Dialogue C1 (D6-5): the latest thing about Irina Dani has reacted to
// (1 sitting detained, 2 walked out, 3 knocked down), so each reaction plays once.
VAR irina_news = 0
// Confirm minors (m06): sub-menu siblings stay on the hub until taken, so a
// one-shot branch is never lost. seen_* are set by the target knots.
VAR seen_monero_talk = false
VAR seen_reporting = false
VAR seen_laundering = false
VAR seen_focus = false
VAR trader_flagged = false
VAR seen_mixing = false
VAR seen_ideology = false
VAR seen_illegal = false
VAR seen_compliance = false
VAR seen_impression = false

// External variables
VAR player_name = "Agent 0x00"
// Dialogue C1 (D6-5): synced; Dani sits two desks from Irina
VAR irina_arrested = false
VAR irina_taken = false
VAR irina_ko = false
VAR satoshi_detained = false // synced: police have him; post-arrest opener (R3 m8)
VAR satoshi_ko = false       // synced: knocked out in his office
VAR daily_report_read = false // m15: set when the player reads Dani's daily report

// ===========================================
// INITIAL MEETING
// ===========================================

=== start ===
#speaker:trader

{first_meeting and not trader_spoken:
    ~ first_meeting = false

    #speaker:narrator
    Narrator: A young trader watches six price charts at once, placing the occasional order without appearing to look at it.

    // Dialogue C2 (D6-53): a first meeting after Irina's fate is settled.
    // R3 m8: the police line waits until Satoshi is detained; a KO gets its own opener.
    {
    - satoshi_detained:
        Dani Okonkwo: Police went through to Satoshi's office. That you?
        + [Something like that.]
            Dani Okonkwo: Right. I'll keep my head down.
            ~ hub_quiet = true
            -> hub
        + [Keep your head down tonight.]
            Dani Okonkwo: Yeah. Planning on it.
            ~ hub_quiet = true
            -> hub
    - satoshi_ko:
        Dani Okonkwo: Something kicked off in Satoshi's office. That you?
        + [Something like that.]
            Dani Okonkwo: Right. I'll keep my head down.
            ~ hub_quiet = true
            -> hub
        + [Keep your head down tonight.]
            Dani Okonkwo: Yeah. Planning on it.
            ~ hub_quiet = true
            -> hub
    - irina_arrested or irina_ko:
        {
        - irina_ko:
            ~ irina_news = 3
        - irina_taken:
            ~ irina_news = 2
        - else:
            ~ irina_news = 1
        }
        Dani Okonkwo: You're the regulator? Is this about Irina? I don't know anything. Honestly. #delivery: nervous, a hitch before the denial
        + [It's a standard audit. Nothing to worry about, if everything's compliant.]
            Dani Okonkwo: Course. Yeah. Shout if you need me.
            ~ hub_quiet = true
            -> hub
        + [What does this place actually do?]
            -> operations_overview
    - else:
        Dani Okonkwo: You're the regulator, yeah? FCA?

        Dani Okonkwo: Don't worry, we're legit. Mostly.

        + [Mostly? That's an interesting qualifier.]
            Dani Okonkwo: Joking. It's all above board. Irina makes sure. Ignore me.
            -> hub

        + [It's a standard audit. Nothing to worry about, if everything's compliant.]
            Dani Okonkwo: Course. Yeah. Shout if you need me.
            ~ hub_quiet = true
            -> hub

        + [What does this place actually do?]
            -> operations_overview
    }
- else:
    // Dialogue C1 (D6-5): news about Irina comes first (the hub prints it).
    {(irina_ko and irina_news < 3) or (irina_taken and not irina_ko and irina_news < 2) or (irina_arrested and not irina_taken and not irina_ko and irina_news < 1):
        -> hub
    }
    Dani Okonkwo: Hi again. What's up?
    ~ hub_quiet = true
    -> hub
}

=== operations_overview ===
#speaker:trader

Dani Okonkwo: Mid-size exchange. Privacy coins, mostly. Monero, Zcash, that sort.

Dani Okonkwo: Fast, cheap, loads of volume. It's a tough market, to be fair.

-> hub

// ===========================================
// CONVERSATION HUB
// ===========================================

=== hub ===
// Dialogue C1 (D6-5): a reopen re-enters here, so the floor's reaction to
// Irina lives in the re-entry line, once per change.
{
- hub_quiet:
    ~ hub_quiet = false
- irina_ko and irina_news < 3:
    ~ irina_news = 3
    Dani Okonkwo: Irina's on the floor and nobody's-- did you-- Don't answer that. #delivery: rushed, then stopping himself short
- irina_taken and not irina_ko and irina_news < 2:
    ~ irina_news = 2
    Dani Okonkwo: They walked Irina out past my desk. Am I next? Honestly, you can tell me.
- irina_arrested and not irina_taken and not irina_ko and irina_news < 1:
    ~ irina_news = 1
    Dani Okonkwo: She's just sitting there. Are you allowed to tell me what's going on? #delivery: barely above a whisper
- else:
    // No filler line here: each answer ends on its own line and the choices follow.
    ~ hub_quiet = false
}

+ {not topic_volume} [How much goes through here in a day?]
    -> volume_discussion

+ {topic_volume and not seen_reporting} [Is that Monero surge suspicious? Do you report it?]
    -> reporting_discussion

+ {not seen_focus} [Why focus on privacy coins?]
    -> privacy_coin_focus

+ {not seen_monero_talk} [Why is so much of this in Monero?]
    -> monero_discussion

+ {not seen_laundering} [Is this place being used to launder?]
    -> laundering_opinion

+ {seen_laundering and not trader_flagged} [You've noticed something, though.]
    -> trader_suspicions

+ {seen_monero_talk and not seen_mixing and not topic_volume} [How does the mixing work?]
    -> mixing_explanation

+ {seen_focus and not seen_ideology} [Sounds more like a religion than a business plan.]
    -> ideology_response

+ {seen_focus and not seen_illegal} [Privacy also hides crime.]
    -> illegal_activity_response

+ {not topic_irina and not irina_arrested and not irina_ko} [What's Dr Volkova like to work for?]
    -> irina_discussion

+ {topic_irina and not seen_compliance and not irina_arrested and not irina_ko} [Does she take compliance seriously?]
    -> irina_compliance

+ {topic_irina and not seen_impression and not irina_arrested and not irina_ko} [Do you get on with her?]
    -> irina_impression

+ [That's all, thanks.]
    #speaker:trader
    Dani Okonkwo: Safe. Er, I mean, no problem.
    ~ hub_quiet = true
    #exit_conversation
    -> hub

// ===========================================
// TRADING VOLUME
// ===========================================

=== volume_discussion ===
#speaker:trader
~ topic_volume = true

Dani Okonkwo: Eight, nine hundred million a day, dollar equivalent. Irina's kit holds up.

Dani Okonkwo: Monero's most of it, and it's gone mad lately. Three, four times normal.

-> hub

=== reporting_discussion ===
#speaker:trader
~ seen_reporting = true

Dani Okonkwo: Depends who's asking. Some people want privacy. Some want to hide money. From a chart they look the same.

Dani Okonkwo: We flag everything. Irina looks at it and files reports when she has to. We're compliant. We're just also, like, private. That's the brand.

-> hub

// ===========================================
// PRIVACY COIN FOCUS
// ===========================================

=== privacy_coin_focus ===
#speaker:trader
~ seen_focus = true
~ topic_monero = true

Dani Okonkwo: Satoshi's thing. "Financial freedom through cryptography." It's on the brochure.

Dani Okonkwo: Pay who you like without the government watching. Privacy's a right, he says.

-> hub

=== ideology_response ===
#speaker:trader
~ seen_ideology = true

Dani Okonkwo: Bit of both. Satoshi believes it, and it pays.

Dani Okonkwo: Privacy traders pay top fees. We do all right.

-> hub

=== illegal_activity_response ===
#speaker:trader
~ seen_illegal = true

Dani Okonkwo: So does cash. You going to shut every bank because some people launder?

Dani Okonkwo: We follow the law. After that it's their business. That's what I'm told.

-> hub

// ===========================================
// MONERO DISCUSSION
// ===========================================

=== monero_discussion ===
#speaker:trader
~ seen_monero_talk = true
~ topic_monero = true

Dani Okonkwo: Monero can't be traced. It's built that way.

Dani Okonkwo: Bitcoin, you can follow a wallet. Monero, you can't. Great for privacy. Great for laundering too, I suppose.

-> hub

=== laundering_opinion ===
#speaker:trader
~ seen_laundering = true

Dani Okonkwo: I mean... I don't ask. I just place trades.

Dani Okonkwo: Irina and Satoshi do compliance.

-> hub

=== trader_suspicions ===
#speaker:trader
~ trader_flagged = true
// Review M1: this is the "flagged the wallets" conversation the task names.
// The tag sits on the line that carries the substance (the wallets), so the task
// counts as soon as it is heard, however the chat is closed afterwards.

Dani Okonkwo: Between us? Some of it's weird. The same few wallets, like clockwork, always after dark. #delivery: lowering his voice

{daily_report_read:
    Dani Okonkwo: You've seen my daily report, then. Those names are real. #complete_task:question_the_trader
- else:
    Dani Okonkwo: I put the wallet names in the daily report. It's on the desk. A few have got "ENTROPY" right there in the address. #complete_task:question_the_trader
}

Dani Okonkwo: I put holds on the big ones over the summer. They came back released inside a day, every time, on Irina's override. So I stopped putting holds on them.

Dani Okonkwo: Honestly? I just want to keep my job and not think about it too hard.

-> hub

=== mixing_explanation ===
#speaker:trader
~ seen_mixing = true

Dani Okonkwo: Bitcoin comes in. We turn it into Monero, bounce it round a few wallets, turn it back into Bitcoin somewhere new.

Dani Okonkwo: The chain sees Bitcoin in, Bitcoin out. The middle's dark. Totally legal. We say so on the website.

-> hub

// ===========================================
// IRINA DISCUSSION
// ===========================================

=== irina_discussion ===
#speaker:trader
~ topic_irina = true

Dani Okonkwo: Irina's scary clever. Like, proper PhD.

Dani Okonkwo: She wrote all our privacy stuff. Zero-knowledge proofs, homo-something encryption. Way over my head.

-> hub

=== irina_compliance ===
#speaker:trader
~ seen_compliance = true

Dani Okonkwo: Obsessively. Every flagged trade goes past her personally.

Dani Okonkwo: She's been stressed lately, mind. Something's bothering her. She won't say what.

-> hub

=== irina_impression ===
#speaker:trader
~ seen_impression = true

Dani Okonkwo: Intense. Bit distant. Fair, though.

Dani Okonkwo: She believes in the privacy thing. I think it gets to her, what people use it for.

-> hub
