// ================================================
// Mission 8: The Mole - THE CONFRONTATION (major scene)
// Speaker: Agent 0x47 'Nightshade'
// Entry knot: start   Completes: confront_nightshade
// Philosophy PRESENTED and REJECTED, never endorsed. Acknowledges the player's
// investigation (nightshade_suspected, suspect_theory). Fate chosen here and
// mirrored to the disposition terminal. Sets nightshade_arrested XOR triple_agent.
// PASS 2: the fate is decided HERE (fate_decided, decide_the_fate). The old
// terminal could not complete the task and could be pressed first. The scene
// opens with disableClose; confront_nightshade completes at the top (lesson 44);
// a re-entry guard skips to after_choice once the fate is set (lesson 14); he
// gives up Tomb Gamma either way (bible); no DONE (lesson 21). The handover
// wording follows canon: SAFETYNET has no arrest powers (lesson 39).
// ================================================

VAR player_name = "Agent 0x00"
VAR nightshade_arrested = false // Synced scenario global: Nightshade handed to the police; also set by the KO-before-fate mapping
VAR nightshade_triple_agent = false
VAR tomb_gamma_location_known = false
VAR nightshade_suspected = false
VAR suspect_theory = ""
VAR debrief_stance = ""
VAR asked_why = false
VAR asked_recruit = false
VAR asked_database = false
VAR asked_architect = false
VAR asked_taught = false
VAR fate_decided = false // Synced scenario global: Nightshade's fate is chosen; also set by the KO-before-fate mapping
VAR database_theft_understood = false // Synced scenario global: the player knows the attacks covered the database theft; also set by the flag4 mappings and the catalogue's onRead
VAR netherton_ko = false
VAR gamma_volunteered = false
// PASS 3 (P6, P8, P9)
VAR named_on_evidence = false
VAR found_go_bag = false
VAR asked_bag = false
VAR nightshade_ko = false
VAR accused_nightshade = false
// PASS 4 (fixes 1, 11)
VAR nightshade_print_lifted = false
VAR asked_cracker = false
// Ending convention: set when the player steps out at the disposition choice to
// finish up first; a reopen then lands back on the choice, not the whole scene.
VAR held_at_choice = false
VAR choice_seen = false
// Blind m08 finding 10: set where he says the teacher's line (synced scenario global).
VAR nightshade_line_heard = false
// PASS 5 (M3, m6): a tipped-off mole tidied his locker; the triple agent's first payment.
VAR nightshade_tidied = false
VAR clearout_outcome = "" // Synced scenario global (PX lift): "stopped" or "let" at the locker
VAR found_deep_state_manual = false // Synced scenario global: the torn page 7 (PX fix 1, M3)
VAR triple_agent_first_payment = false
// Puzzle chains C2 (N1, N2): why he tidied, when no accusation did it.
VAR locker_seen_picked = false // Synced scenario global: seen picking a locker
VAR offduty_agent_ko = false // Synced scenario global: the off-duty agent knocked out
VAR analyst_ko = false // Synced scenario global (design C1, m6): the junior analyst knocked out
VAR athena_ko = false // Synced scenario global (design C1, m6): ATHENA's avatar knocked out
// PASS 5 (alignment C2, J2, J4): an accusation of either innocent man tips him
// off too; the go-bag's contents are known only once he is named.
VAR accused_vector = false
VAR accused_phantom = false
VAR go_bag_lining_known = false
// Design C2 (N2): the first tip-off's cause, recorded when it happened
// ("accused_vector", "accused_phantom", "accused_nightshade", "locker",
// "offduty", "analyst", "athena", "director"). N3: punched in his lab and left standing.
VAR tipoff_source = "" // Synced scenario global (design C2, N2): the first tip-off's cause
VAR nightshade_hostile = false
// Phase 4 dialogue C1 (D8-11): the Director punched and left standing.
VAR netherton_hostile = false // Synced scenario global
// Phase 4 dialogue C1 (D8-9): after_choice's line is the re-entry line, so the
// walk-out batch skips it once (the quiet-flag pattern).
VAR after_quiet = false
// Blind run A fixes (finding 4): the scene opens on entering the suite, so the
// evidence wall gets an optional beat here. Since the post-engine follow-ups
// (2026-10-16) the scene opens 6 s after entry (delayMs), and this beat stays
// as the case recap. Synced scenario global, the wall's own condition.
VAR found_nightshade_profile = false
// Reload resume: synced scenario global, set when he breaks. A reload runs `start` again
// (the room-entry mapping targets it), so start diverts a mid-scene reload into the
// topic hub instead of replaying the opening.
VAR nightshade_scene_opened = false
// Local: the wall is offered once.
VAR wall_read = false
// Confession by evidence (MI2, 23 Dec): the piece that broke him. Synced scenario global, read by
// the debrief: "mail" or "print" (the first piece), "pressed" (he argued first).
VAR nightshade_broken_by = ""
// Local: the print was put to him as evidence, so the opening doesn't bring it up again.
VAR print_shown = false

=== start ===
{ fate_decided: -> after_choice }
{ held_at_choice: -> the_choice.again }
{ nightshade_scene_opened: -> back_at_table }
~ wall_read = false // a reload before the pick offers the wall again
// m08 fixes v2 (8e): confront_nightshade ticks when he breaks (opening, back_at_table), not here.
Narrator: The room records everything. Nightshade stands at the table with both hands flat on it. Behind him the evidence wall is lit.
-> evidence

// PX T3: a reload mid-scene lands on the topics with a line on screen, not a blank speech area.
=== back_at_table ===
// m08 fixes v2 (8e): a reload after he broke ticks it again (idempotent).
#complete_task:confront_nightshade
Narrator: Nightshade hasn't moved from the table. His hands are still flat on it.
-> hub

// The player opens the case with what they hold (PX row 2; MI2 23 Dec). He concedes what a
// piece proves and no more: the mail and the thumbprint put the leak in his hand and break
// him; the root log, the ticket and silence get a concession and a denial, then `press`.
// nightshade_scene_opened is set when he breaks, not before: a reload before then replays
// the opening, so his admission is never skipped.
=== evidence ===
+ { not wall_read } [(Read the wall first.)]
    ~ wall_read = true
    -> wall
+ [(Point to the root log.)]
    Agent 0x47 'Nightshade': Terminal 03 is my bench, and yes, the plan was open on it for forty-seven minutes. I'm a planner. I read plans.
    Agent 0x47 'Nightshade': That log has no name on it. The door audit puts me in the lab. Neither of them puts a word of that plan in ENTROPY's hands.
    -> press
+ [(Point to the mail to the Architect.)]
    ~ nightshade_scene_opened = true
    ~ nightshade_broken_by = "mail"
    Agent 0x47 'Nightshade': Yes, I wrote that. Forty-seven minutes with the Portland plan at my own bench, two days before you deployed. Then I told the Architect what was in it.
    -> opening
+ { nightshade_print_lifted } [(Point to the thumbprint from the stick.)]
    ~ nightshade_scene_opened = true
    ~ nightshade_broken_by = "print"
    ~ print_shown = true
    Agent 0x47 'Nightshade': My thumb, on my stick. I won't insult you by calling it a plant. #delivery: after a pause, almost amused
    Agent 0x47 'Nightshade': Forty-seven minutes with the Portland plan at my bench, two days before you deployed. My copy of what I sent the Architect was on it.
    -> opening
+ { go_bag_lining_known and not nightshade_tidied and clearout_outcome != "let" } [(Bring up the Helena ticket.)]
    // His hub answer on the flight is given here, so the hub question retires.
    ~ asked_bag = true
    Agent 0x47 'Nightshade': One way to Montana. I packed for it, and then I stayed.
    Agent 0x47 'Nightshade': Running would have been a confession. I preferred to make you prove it.
    -> press
+ [(Say nothing.)]
    Agent 0x47 'Nightshade': I teach that. Leave a silence and they'll fill it.
    Agent 0x47 'Nightshade': The door audit has me in the Crypto Lab from quarter past ten. What I did there, you'll have to show me. #delivery: evenly, turning the lesson back on you
    -> press

// A piece he argued with is on the table. Only the mail or the print moves him. Every
// route holds the mail (the suite needs all four flags), so this menu is never empty.
=== press ===
+ [(Put the mail to the Architect on the table.)]
    ~ nightshade_scene_opened = true
    ~ nightshade_broken_by = "pressed"
    Agent 0x47 'Nightshade': Yes. I wrote it, and I sent it to the Architect. That's the part you came for. #delivery: quietly, the fight gone out of it
    -> opening
+ { nightshade_print_lifted } [(Put the thumbprint from the stick on the table.)]
    ~ nightshade_scene_opened = true
    ~ nightshade_broken_by = "pressed"
    ~ print_shown = true
    Agent 0x47 'Nightshade': My own thumb. All right. That stick held my copy of the mail. I sent the Architect the plan.
    -> opening

=== wall ===
Narrator: The root log and the mail to the Architect, pinned up in the order you sent them. The door audit hangs beside them.
{ found_nightshade_profile:
    Narrator: Under it, Okafor's evaluation, with the Director's seal across the recommendation.
- else:
    // PX T2: without the evaluation the wall still has something of its own (evidence_display's heading).
    Narrator: The heading used to read three persons of interest. Now there's one name on it: his.
}
-> evidence

=== opening ===
// m08 fixes v2 (8e): every break (mail, print, pressed) comes through here.
#complete_task:confront_nightshade
Agent 0x47 'Nightshade': The handle they stripped off the Portland intercept was mine. I could have scrubbed it years ago.
// Blind m08 finding 12: the one-option beats "(Say nothing.)" and "(Hold his gaze.)" are gone; the scene runs on.
{
- accused_nightshade:
    Agent 0x47 'Nightshade': You're wondering why I didn't. Vanity, partly. I wanted to see how long you'd take.
// PX regrade 759 (N2): he has just demanded proof, so he doesn't say he wanted understanding.
- nightshade_broken_by == "pressed":
    Agent 0x47 'Nightshade': You're wondering why I didn't. I wanted to be caught by someone who could prove it.
- else:
    Agent 0x47 'Nightshade': You're wondering why I didn't. Some part of me wanted to be caught by someone who'd understand. I misjudged that, I think.
}
// PASS 3 (impl review M2): after his answer to "Why didn't you?", so the
// question keeps its meaning.
{
- nightshade_ko:
    Agent 0x47 'Nightshade': You put me on the floor before you had a case. I've had worse from people I liked less.
- nightshade_hostile:
    // Design C2 (N3): punched and left standing.
    Agent 0x47 'Nightshade': You hit me and walked away. I've been deciding ever since whether that was nerves or a message.
}
// PASS 4 (fix 10): its own block, so it plays alongside the KO or hostile line above.
// The accusation is only on offer before he is named, so this is always early.
// PASS 5 (M3): a tip-off now has a cost. If the locker was still untouched he
// cleared it (nightshade_tidied); if the player had been in first, there was
// nothing left to clear.
// Design C2 (N2): the tidy's reason is the first tip-off's cause
// (tipoff_source, written once, when it happened), not a fixed order over
// globals that can be set later (a KO after the naming, an accusation after a
// KO). The empty case is a game saved before the source was recorded.
{
// PX lift: what happened at the locker comes before any earlier cause.
- clearout_outcome == "stopped":
    Agent 0x47 'Nightshade': You made me put the bag back. So I told my people I was burned before I reached the lab.
// PX regrade N3: an accusation out loud, before or after the locker, is a warning too.
- clearout_outcome == "let" and accused_nightshade:
    Agent 0x47 'Nightshade': You let me empty that bag, and you named me to my face. So I told my people I was burned.
- clearout_outcome == "let":
    Agent 0x47 'Nightshade': I took your silence at the locker for nerves, so I warned nobody.
- nightshade_tidied and tipoff_source == "archive":
    Agent 0x47 'Nightshade': ATHENA logs the archives door too. You read the audit, and I read your entry. So I emptied my go-bag and wiped the file off the stick.
- nightshade_tidied and tipoff_source == "accused_nightshade":
    Agent 0x47 'Nightshade': You said it to my face before you could prove it. So I emptied my go-bag and wiped the file off the stick.
- nightshade_tidied and (tipoff_source == "accused_vector" or tipoff_source == "accused_phantom"):
    // Alignment C3 (browser R3): both innocents accused.
    Agent 0x47 'Nightshade': You put it on {accused_vector and accused_phantom:Vector and Phantom both|{accused_vector:Vector|Phantom}} in front of the floor. Walls are thin here. So I emptied my go-bag and wiped the file off the stick.
// Puzzle chains C2 (N1, N2): the off-duty agent's catch and his KO.
- nightshade_tidied and tipoff_source == "locker":
    Agent 0x47 'Nightshade': Somebody saw you at the lockers in the break room. On this floor that reaches me before the kettle boils.
    Agent 0x47 'Nightshade': So I emptied my go-bag and wiped the file off the stick.
- nightshade_tidied and tipoff_source == "offduty":
    Agent 0x47 'Nightshade': You left a man out cold in the break room. That was round the building before he woke. So I emptied my go-bag and wiped the file off the stick.
// Design C1 (m6): the analyst's and ATHENA's KOs.
- nightshade_tidied and tipoff_source == "analyst":
    Agent 0x47 'Nightshade': You knocked a junior analyst out at her desk, in front of the whole floor. So I emptied my go-bag and wiped the file off the stick.
- nightshade_tidied and tipoff_source == "athena":
    Agent 0x47 'Nightshade': You put ATHENA's avatar on the floor, and ATHENA logs to everyone with planning access. Including me. So I emptied my go-bag and wiped the file off the stick.
- nightshade_tidied and tipoff_source == "breach":
    Agent 0x47 'Nightshade': ATHENA logs every door. You went into the server room, and I read the entry within minutes. So I emptied my go-bag and wiped the file off the stick.
- nightshade_tidied and tipoff_source == "watch":
    // R2 slice 2 (m25): a duty officer put down on the ops floor.
    Agent 0x47 'Nightshade': You knocked a duty officer down on the ops floor. The watch log goes to all planning staff, and I'm one. So I emptied my go-bag and wiped the stick.
- nightshade_tidied and tipoff_source == "director":
    Agent 0x47 'Nightshade': The Director went asking questions on my floor. I can count. So I emptied my go-bag and wiped the file off the stick.
- nightshade_tidied:
    Agent 0x47 'Nightshade': Word reached me before you did. So I emptied my go-bag and wiped the file off the stick.
- accused_nightshade:
    Agent 0x47 'Nightshade': You said it to my face before you could prove it. By then you'd been through my locker, so there was nothing left to tidy.
}
// PX fix 1 (M3): "Not well enough" only when the player holds something that
// survived the tidy: the torn page he missed, or the print already put to him as evidence.
{ nightshade_tidied and (print_shown or (found_deep_state_manual and not nightshade_print_lifted)):
    Agent 0x47 'Nightshade': Not well enough, it seems.
}
// PASS 4 (fix 1): the thumbprint lifted off the USB stick.
{ nightshade_print_lifted and not print_shown:
    { nightshade_tidied:
        Agent 0x47 'Nightshade': Not well enough. You printed the stick. Fifteen years, and I forgot my own thumb.
    - else:
        Agent 0x47 'Nightshade': And you printed the stick. Of course you did. I'd have told you nobody planted it, if you'd asked.
    }
}
// R3 slice 3 (m6): the closing "I stopped hiding what I am" line is cut; the opening runs straight into the first choice.
-> hub

=== hub ===
// Playtest round: the database reveal and the Architect come last among the topics.
+ { not asked_why } [Two people are dead. Say what you actually did.]
    ~ asked_why = true
    Agent 0x47 'Nightshade': I gave them your deployment. Four fires, one bucket, and you in one of them. I did the arithmetic of who, and did it anyway.
    Agent 0x47 'Nightshade': I'm not asking you to forgive the sum. I'm telling you I did it with my eyes open.
    -> hub
+ { not asked_recruit } [When. When did they turn you?]
    ~ asked_recruit = true
    Agent 0x47 'Nightshade': Training. My own, in the barracks you slept in years later. They found me at twenty-three, half-formed and already tired. #set_global:asked_recruit:true
    Agent 0x47 'Nightshade': Not with money. Money buys a coward. They look for the ones who've started to suspect it's all a delaying action.
    Agent 0x47 'Nightshade': Then they waited fifteen years. I doubt I was the only tired one they found.
    -> hub
// R2 slice 2 (m13): the PIN-device question is gone. Its only source was a dossier line
// the player may never have read.
+ { not asked_taught } [Netherton told me to learn mole-catching from you.]
    ~ asked_taught = true
    Agent 0x47 'Nightshade': He did. Every word I taught you was true. I just never said where I'd learned it.
    Agent 0x47 'Nightshade': I'm glad it was my own lesson that caught me. I know how that sounds. It's the last lesson I've got.
    -> hub
+ { go_bag_lining_known and not nightshade_tidied and clearout_outcome != "let" and not asked_bag } [You had a flight to Montana the morning after Portland. Why are you still here?]
    ~ asked_bag = true
    Agent 0x47 'Nightshade': Because a man who runs has confessed. I preferred to make you prove it.
    { asked_architect:
        Agent 0x47 'Nightshade': You have the coordinates now. Montana was always where I was going. It seems you'll get there first.
    - else:
        Agent 0x47 'Nightshade': Montana. Ask me where the database went.
    }
    -> hub
+ { not asked_database } [The four attacks were cover for something else. Weren't they?]
    ~ asked_database = true
    ~ database_theft_understood = true
    Agent 0x47 'Nightshade': Yes. The attacks were the noise. While you and Netherton chose which fire to fight, they walked the threat database out through a door I left open.
    Agent 0x47 'Nightshade': Every vulnerability SAFETYNET has ever catalogued. The dead were... the cost of your attention being elsewhere.
    -> hub
+ { asked_database and not asked_architect } [Then where did it go? Where's The Architect?]
    ~ asked_architect = true
    Narrator: He studies you for a long moment.
    Agent 0x47 'Nightshade': You want the workshop. Tomb Gamma. I'll give it to you freely. I'd like, just once, to be the one who tips the board over.
    Agent 0x47 'Nightshade': Forty-seven point two-three-eight-two north. One-twelve point five-one-five-six west. #set_global:tomb_gamma_location_known:true
    Agent 0x47 'Nightshade': An old Cold War bunker in Montana. The database went there, and so did the man who put me here fifteen years ago.
    ~ tomb_gamma_location_known = true
    -> hub
// Blind m08 finding 9: back from the hub, the short re-entry line, not the full warning again.
+ { asked_architect } [Enough. It's time to decide what happens to you.] -> choice_entry
+ { not asked_architect } [Enough talk. What happens to you now.] -> choice_entry

=== choice_entry ===
{ choice_seen: -> the_choice.again | -> the_choice }

=== the_choice ===
// Blind m08 round 2: a reopen re-enters the knot of the saved choices (this one, as the options
// stitch lives inside it), so the guard sits here: once seen, every way in gives the short line.
{ choice_seen: -> again }
~ choice_seen = true
// m08 blind part 2: held_at_choice is cleared by the two real choices below, not here.
// The engine reads on past the exit tag of "Not yet" and runs this knot's top, which
// cleared the flag before the save, so the next visit fell through to the hub.
Narrator: The disposition screen behind you takes one entry per detainee, and {netherton_ko:the Director will countersign it when he is back on his feet|{netherton_hostile:the Director, who will not see you tonight, countersigns whatever goes in|the Director countersigns whatever goes in}}. Once it is entered, the case closes. If you have anything left to do in the building, finish it first.
{ tomb_gamma_location_known:
    Narrator: A court makes him answer for it in public, and you already hold the coordinates. A leash keeps him talking, but it also keeps a man who sold two of your colleagues inside SAFETYNET.
- else:
    Narrator: A court makes him answer for it in public, but whatever he has not told you yet goes into the cell with him. A leash keeps him talking, but it also keeps a man who sold two of your colleagues inside SAFETYNET.
}
Agent 0x47 'Nightshade': So. What does SAFETYNET do with a man who thinks he was right?
-> options

// Re-entry after "Not yet": one line, the warning kept, then the choices. The full
// narration above plays only the first time.
= again
Narrator: The disposition screen is waiting, and so is Nightshade. Once it is entered, the case closes.
-> options

= options
+ [No deals. The police get the file. You answer for those two names in court. #ending_check]
    #complete_task:decide_the_fate
    ~ held_at_choice = false
    ~ nightshade_arrested = true
    -> lock_in ->
    Agent 0x47 'Nightshade': Clean. Predictable. I'd expect nothing else from you, and I mean that as a compliment.
    Agent 0x47 'Nightshade': Enter it. I won't fight it.
    -> aftermath
+ [No cell. A leash. Feed us ENTROPY, and pay it back an inch a day. #ending_check]
    #complete_task:decide_the_fate
    ~ held_at_choice = false
    ~ nightshade_triple_agent = true
    -> lock_in ->
    ~ triple_agent_first_payment = true
    Agent 0x47 'Nightshade': You've grown a ruthless streak since I taught you. I approve, which should frighten you more than it does.
    Agent 0x47 'Nightshade': First payment, then. Tomb Gamma's defences came out of our own threat database. I'll tell you which entries when you're at its door.
    Agent 0x47 'Nightshade': I'll be your ghost inside their machine, for exactly as long as it suits me. Never forget I told you that part. #set_global:triple_agent_first_payment:true
    -> aftermath
+ { not tomb_gamma_location_known } [Wait. There are things I haven't asked him yet.]
    ~ held_at_choice = false
    -> hub
+ [Not yet. There is something I want to finish first.]
    ~ held_at_choice = true
    Agent 0x47 'Nightshade': Of course. I am not going anywhere. Come back when you are ready.
    #exit_conversation
    -> the_choice.again

// PASS 2 playtest D1 found End Conversation ignoring disableClose; the engine
// now hides it (base-minigame.js), so only a reload can interrupt the scene.
// Everything the outcome needs (fate, fate_decided, Tomb Gamma) is still
// written in the same step as the choice, so an interruption anywhere after it
// leaves a complete state; the lines that follow are delivery only.
=== lock_in ===
~ fate_decided = true
// The leash pays the location as its first payment. The arrest gets it only if the
// player asked before choosing (asked_architect set tomb_gamma_location_known).
{ nightshade_triple_agent and not tomb_gamma_location_known:
    ~ gamma_volunteered = true
    ~ tomb_gamma_location_known = true
}
->->

=== gamma_asked ===
// R2 slice 2 (m8): no one-option choice. He volunteers the place.
Agent 0x47 'Nightshade': You never asked where the database went. Tomb Gamma. You'll have it freely, because I'd like, just once, to be the one who tips the board over.
Agent 0x47 'Nightshade': Forty-seven point two-three-eight-two north, one-twelve point five-one-five-six west.
Agent 0x47 'Nightshade': An old Cold War bunker in Montana. Everything they took from us went there, and so will you.
->->

=== gamma_withheld ===
Agent 0x47 'Nightshade': You never asked where the database went, so the address stays with me, and so does what I know of its defences. The court won't ask.
Agent 0x47 'Nightshade': Tomb Gamma is only a name in your file now.
->->

=== aftermath ===
{
- gamma_volunteered:
    -> gamma_asked ->
- nightshade_arrested and not tomb_gamma_location_known:
    -> gamma_withheld ->
- nightshade_arrested:
    // R2 slice 2 (m30): arrested after the Architect question. The cost is said here, once.
    Agent 0x47 'Nightshade': Take the coordinates to Netherton. How it's defended I'll keep to myself. The court won't ask.
- else:
    Agent 0x47 'Nightshade': Take the coordinates to Netherton. Tomb Gamma won't wait for you to grieve me.
}
{
- netherton_ko:
    Narrator: You type the entry. The countersignature field stays empty. The Director is still with the medic.
- netherton_hostile:
    Narrator: You type the entry. The countersignature arrives a minute later, from an office that won't open its door to you.
- else:
    Narrator: You type the entry. The Director's countersignature appears before you've looked away.
}
// PASS 4 (dialogue): the teacher's line from m07, unexplained.
Agent 0x47 'Nightshade': And 0x00. Let it hurt afterwards, not during. #set_global:nightshade_line_heard:true
~ after_quiet = true
#exit_conversation
-> after_choice

=== after_choice ===
{ not after_quiet:
    Agent 0x47 'Nightshade': {nightshade_triple_agent: Go on. The Director's waiting.|Go on. I'll still be here when the police come.}
}
~ after_quiet = false
+ [Leave him.]
    ~ after_quiet = true
    #exit_conversation
    -> after_choice
