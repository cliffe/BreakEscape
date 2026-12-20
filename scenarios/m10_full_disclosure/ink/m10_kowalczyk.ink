INCLUDE m10_carryover_vars.ink
VAR end_quiet = false   // end_rest: skip the line once after an exit
// ================================================
// Mission 10: Full Disclosure - Halina Kowalczyk, WREN (Halina Kowalczyk 'Lantern')
// Group B, stage 7b. Contract §1.4. One file, six copies, each with its own
// saved story and its own currentKnot: kowalczyk_post -> post,
// kowalczyk_van -> van, kowalczyk_so -> so, kowalczyk_ws -> ws,
// kowalczyk_pr -> pr, kowalczyk_hall -> hall (RL §2.9).
// Every line before the accusation is true. No pronoun for WREN before it.
// A bunker copy's own knot plays once, on the first talk; after that a
// re-talk lands on menu (the knot that owns the saved choices).
// The face-to-face accusation (arc §8.4): four cards in order, her two lies,
// the crack, C18, then "I liked you. I'd still have pressed it." A card shows
// only once the player holds what it says; without it, "stonewall" records
// the same right accusation without the crack (C18 then waits for 06:00).
// No DONE or END: exits divert to a resting knot (PASS2 lesson 21).
// ================================================

VAR kow_quiet = false
VAR kow_case_asked = false
VAR kow_door_asked = false
VAR kow_cracker_asked = false
VAR kow_from_peel = false

=== function kow_can_accuse() ===
~ return clue_door_log and clue_bench_log and whodunit_live and accused == "" and not wren_at_core and ending == "" and not sleeper_closed

// Arakawa is beside her in every bunker room unless he is at the blast door,
// down, or sent back.
=== function kow_arakawa_here() ===
~ return not nightshade_tethered and not arakawa_ko and officer_out != "arakawa"

// A copy with no currentKnot lands by the latest room entered.
=== start ===
{ending != "": -> end_rest}
{
- m09_recruiter_offer == "taken":
    -> van
- server_hall_entered:
    -> hall
- power_room_entered:
    -> pr
- workshop_entered:
    -> ws
- security_office_entered:
    -> so
- else:
    -> post
}

// ---------------- the forward post ----------------

// The kit check, and the pair back (arc §5.2 item 5).
=== post ===
{ending != "": -> end_rest}
{
- kow_quiet:
    ~ kow_quiet = false
- pair_back:
    Halina Kowalczyk 'Lantern': Back in one piece. Mostly mud.
- else:
    Halina Kowalczyk 'Lantern': Kit check. If it opens a door, it's in this case.
}
+ {not pair_back and not kow_case_asked} [What's in the case?]
    ~ kow_case_asked = true
    Halina Kowalczyk 'Lantern': Everything that opens a door. Arakawa packed half of it, so if anything jams, it's his half.
    ~ kow_quiet = true
    -> post
+ {pair_back and not kow_door_asked} [Where did you go?]
    ~ kow_door_asked = true
    Halina Kowalczyk 'Lantern': Door end. Service door's real. Steel, a reader, a camera that doesn't move.
    ~ kow_quiet = true
    -> post
+ {m09_completed and not kow_cracker_asked} [The cracker.]
    ~ kow_cracker_asked = true
    Halina Kowalczyk 'Lantern': Same one as Helena. Bring it back this time.
    ~ kow_quiet = true
    -> post
+ [See you down there.]
    Halina Kowalczyk 'Lantern': I'll be a room ahead. I always am.
    ~ kow_quiet = true
    #exit_conversation
    -> post

// On taken: cuffed in the van. The aside asks C18; if it was closed before
// she got an answer, she asks again here.
=== van ===
{ending != "": -> end_rest}
{
- kow_quiet:
    ~ kow_quiet = false
- kowalczyk_answer == "":
    Halina Kowalczyk 'Lantern': When did you know?
- else:
    Halina Kowalczyk 'Lantern': Go on. He's expecting you.
}
+ {kowalczyk_answer == ""} [In Helena. She sold me your name.]
    ~ kowalczyk_answer = "bench"
    -> van_after
+ {kowalczyk_answer == ""} [Before Helena. I had a feeling about you.]
    ~ kowalczyk_answer = "briefing"
    -> van_after
+ [I'll see you at six.]
    Halina Kowalczyk 'Lantern': I'll be in this van. Where else.
    ~ kow_quiet = true
    #exit_conversation
    -> van

=== van_after ===
Narrator: She turns back to the window.
~ kow_quiet = true
#exit_conversation
-> van

// ---------------- below ground ----------------

// Security office: the photo line; on the tether she goes ahead from here.
=== so ===
{ending != "": -> end_rest}
Halina Kowalczyk 'Lantern': Nice photo. They've got your good side. You don't have a good side.
{nightshade_tethered: -> peel}
~ kow_quiet = true
-> menu

// Workshop: on wren_warned she goes ahead a room early (arc §8.5).
=== ws ===
{ending != "": -> end_rest}
{wren_warned:
    Halina Kowalczyk 'Lantern': They knew we were coming. Saves us knocking.
    -> peel
}
Halina Kowalczyk 'Lantern': Smells like the electronics lab at school. I loved that room.
~ kow_quiet = true
-> menu

=== pr ===
{ending != "": -> end_rest}
Halina Kowalczyk 'Lantern': Bakelite. Don't touch anything older than your nan.
~ kow_quiet = true
-> menu

// Server hall: the default peel-off.
=== hall ===
{ending != "": -> end_rest}
-> peel

// The peel-off (arc §6.3 item 7): the last face-to-face chance. The line that
// closes it sets kowalczyk_gone_ahead; her copies hide on it.
=== peel ===
Halina Kowalczyk 'Lantern': I'll take the service side and meet you at the lock.
+ {kow_can_accuse()} [Before you go. You're WREN.]
    ~ kow_from_peel = true
    -> accuse_check
+ [See you at the lock.]
    ~ kowalczyk_gone_ahead = true
    Halina Kowalczyk 'Lantern': Don't be late.
    #exit_conversation
    -> gone

=== gone ===
Halina Kowalczyk 'Lantern': Service side. Go on.
+ [Go.]
    Halina Kowalczyk 'Lantern': Going.
    #exit_conversation
    -> gone

// The resting knot for every bunker copy.
=== menu ===
{ending != "": -> end_rest}
{
- kow_quiet:
    ~ kow_quiet = false
- else:
    Halina Kowalczyk 'Lantern': What do you need? Quick.
}
+ {kow_can_accuse()} [You're WREN.]
    ~ kow_from_peel = false
    -> accuse_check
+ [Keep moving.]
    Halina Kowalczyk 'Lantern': Always.
    ~ kow_quiet = true
    #exit_conversation
    -> menu

// ---------------- the face-to-face accusation ----------------

// HaX says the cost of a wrong name before the player commits, in the same
// words for every officer (the raid files use the same shape), so the
// check gives nothing away.
=== accuse_check ===
// Playtest R1 m-1: a condition, not a verdict, for the right officer too.
agent_0x99: If that's wrong, Kowalczyk's off the raid till you can clear her. Sure?
+ [I'm sure.]
    -> card_1
+ [Forget I said it.]
    Halina Kowalczyk 'Lantern': Said what?
    {kow_from_peel: -> peel}
    ~ kow_quiet = true
    -> menu

// Each card knot opens on her last line, so a re-talk mid-scene lands on the
// card still to play. Every card knot also offers the stonewall.
=== card_1 ===
Halina Kowalczyk 'Lantern': Me? Go on, then. Show me.
+ [The service door opened at ten past two. Malhotra's badge.]
    -> card_2
+ [That's enough. Netherton can have you.]
    -> stonewall

// Card 1, the alibi: her first lie, broken by what HaX heard.
=== card_2 ===
Halina Kowalczyk 'Lantern': Malhotra's badge, Malhotra's door. Ask him.
+ [He was on with HaX at ten past. Somebody copied his badge.]
    -> card_3
+ [That's enough. Netherton can have you.]
    -> stonewall

// Card 2, the cloner in the case (clue 3).
=== card_3 ===
Halina Kowalczyk 'Lantern': Then somebody did. Wasn't me.
+ {clue_bench_log} [A cloner in our breaching case copied it at one fifty-eight.]
    -> card_4
+ [That's enough. Netherton can have you.]
    -> stonewall

// Her second lie, broken from the player's own memory (card 3).
=== card_4 ===
Halina Kowalczyk 'Lantern': I packed that case with Arakawa. Ask him where he was at ten past.
+ [At the gate, next to me. I was there.]
    -> card_5
+ [That's enough. Netherton can have you.]
    -> stonewall

// Card 4, her own words. Needs the bench seen (the casings on its rack).
=== card_5 ===
Narrator: For a moment she has nothing to say.
// Puzzle chains P5: the rack seen, not just the room entered.
+ {cracker_rack_seen} [You said it never went through stores. Its twins are on the rack in the workshop.]
    -> crack
+ [That's enough. Netherton can have you.]
    -> stonewall

// The crack. The accusation's globals are written here, on the last card.
// Stage 9: her copies hide on accused, so that hide wants to wait for
// conversation_closed, or the rest of this scene plays to an empty room.
=== crack ===
~ accused = "kowalczyk"
~ sleeper_caught = true
~ wren_held = true
{m09_completed:
    agent_0x99: You handed me that cracker in Helena. I trusted it because it was yours.
}
Halina Kowalczyk 'Lantern': Well. It was a good cracker. #delivery: flat on the first word, then almost laughing, rueful
// m09 A1: what the player said to her about it on the apron.
{
- m09_kowalczyk_reply == "warm":
    Halina Kowalczyk 'Lantern': You thanked me for it in Helena. I'd have liked to deserve that.
- m09_kowalczyk_reply == "flat":
    Halina Kowalczyk 'Lantern': In your pocket, you said. You never did trust it. Fair.
}
{kow_arakawa_here():
    Narrator: Arakawa looks away.
}
Halina Kowalczyk 'Lantern': When did you know?
+ {clue_bench_log and signout_read} [When the cloner turned up in our case. Then your name on the sheet.]
    ~ kowalczyk_answer = "bench"
+ {clue_bench_log and not signout_read} [When the cloner turned up in our case.]
    ~ kowalczyk_answer = "bench"
+ [At the briefing. You laughed too easily.]
    ~ kowalczyk_answer = "briefing"
+ [I didn't. I worked it out.]
    ~ kowalczyk_answer = "worked_out"
- Halina Kowalczyk 'Lantern': I liked you. I'd still have pressed it.
Director Magnus Netherton: Hold her there. A minder is on the way down.
~ kow_quiet = true
#exit_conversation
-> held

// The right accusation without the cards: same globals, no crack, no C18
// (06:00 asks it, since kowalczyk_answer stays "").
=== stonewall ===
~ accused = "kowalczyk"
~ sleeper_caught = true
~ wren_held = true
Halina Kowalczyk 'Lantern': Then he can come down and ask me himself.
Director Magnus Netherton: Hold her there. A minder is on the way down.
~ kow_quiet = true
#exit_conversation
-> held

=== held ===
{
- kow_quiet:
    ~ kow_quiet = false
- else:
    Halina Kowalczyk 'Lantern': I'm not going anywhere. Your minder's slow.
}
+ [Sit tight.]
    Halina Kowalczyk 'Lantern': Like I've got a choice.
    ~ kow_quiet = true
    #exit_conversation
    -> held

// Stage 9 walkthrough R1b-M1: after his ending, nothing in-raid. One quiet line
// by ending, none from SAFETYNET people on Join (a narrator beat), and the exit.
=== end_rest ===
{
- end_quiet:
    ~ end_quiet = false
- ending == "joined":
    Narrator: Kowalczyk doesn't look at you.
- sleeper_caught or wren_at_core or kowalczyk_ko or accused == "kowalczyk":
    Narrator: Kowalczyk looks at the floor.
- ending == "executed":
    Narrator: Kowalczyk says nothing.
- ending == "scorched":
    Halina Kowalczyk 'Lantern': Out. I've got the case.
- else:
    Halina Kowalczyk 'Lantern': Long night. Go on, I'll pack the case.
}
+ [(Leave it.)]
    ~ end_quiet = true
    #exit_conversation
    -> end_rest
